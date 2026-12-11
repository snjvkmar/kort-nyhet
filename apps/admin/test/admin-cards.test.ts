import { beforeEach, describe, expect, it } from 'vitest';
import type { AdminCardList } from '@kort-nyhet/shared/admin-schema';
import { env } from 'cloudflare:workers';
import { getCard, getFeed } from '@kort-nyhet/shared/db';
import type { Card } from '@kort-nyhet/shared/schema';
import { ADMIN, EDITOR, api, auditActions, draft, resetDb } from './admin-helpers';

beforeEach(resetDb);

const create = async (who = EDITOR, extra = {}) =>
  (await (await api(who, 'POST', '/cards', { ...draft, ...extra })).json()) as Card;
// What readers see: the reader Worker's feed query against the same D1 (HTTP layer is tested in apps/reader).
const feedIds = async () => (await getFeed(env.DB, { limit: 50 })).items.map((c) => c.id);

describe('admin cards', () => {
  it('creates a draft with a ULID id and an audit row', async () => {
    const res = await api(EDITOR, 'POST', '/cards', { ...draft, status: 'published' });
    expect(res.status).toBe(201);
    const card = (await res.json()) as Card;
    expect(card.id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(card).toMatchObject({ status: 'draft', created_by: EDITOR, published_at: null });
    expect(await auditActions()).toEqual(['card.create']);
  });

  it.each([
    ['long headline', { headline: 'x'.repeat(71) }],
    ['long summary', { summary: 'x'.repeat(401) }],
    ['summary over 50 words', { summary: 'ord '.repeat(51) }],
    ['http source', { source_url: 'http://example.com' }],
    ['missing source', { source_name: undefined }],
  ])('rejects %s with 400 invalid_body', async (_, bad) => {
    const res = await api(EDITOR, 'POST', '/cards', { ...draft, ...bad });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe('invalid_body');
  });

  it('rejects unknown categories and bad JSON', async () => {
    expect((await api(EDITOR, 'POST', '/cards', { ...draft, category_id: 99 })).status).toBe(400);
    const res = await api(EDITOR, 'POST', '/cards', '{not json');
    expect(await res.json()).toEqual({ error: 'invalid_json' });
  });

  it('updates fields, gets by id and 404s unknown ids', async () => {
    const card = await create();
    const res = await api(EDITOR, 'PUT', `/cards/${card.id}`, { headline: 'Endret', teaser: null });
    expect(res.status).toBe(200);
    expect(((await res.json()) as Card).headline).toBe('Endret');
    expect(((await (await api(EDITOR, 'GET', `/cards/${card.id}`)).json()) as Card).summary).toBe(draft.summary);
    expect((await api(EDITOR, 'GET', '/cards/01JG00000000000000000000ZZ')).status).toBe(404);
    expect((await api(EDITOR, 'GET', '/cards/nope')).status).toBe(404);
    expect((await api(EDITOR, 'PUT', `/cards/${card.id}`, { headline: '' })).status).toBe(400);
  });

  it('lists with status, category and search filters and a cursor', async () => {
    const a = await create(EDITOR, { headline: 'Fotball 100% sikkert' });
    const b = await create(EDITOR, { headline: 'Teater', category_id: 2 });
    const c = await create();
    await api(EDITOR, 'POST', `/cards/${b.id}/publish`);
    await api(EDITOR, 'POST', `/cards/${c.id}/publish`, { published_at: '2099-01-01T00:00:00Z' });
    const list = async (q: string) =>
      ((await (await api(EDITOR, 'GET', `/cards?${q}`)).json()) as AdminCardList);
    expect((await list('')).items.map((x) => x.id)).toEqual([c.id, b.id, a.id]);
    expect((await list('status=draft')).items.map((x) => x.id)).toEqual([a.id]);
    expect((await list('status=published')).items.map((x) => x.id)).toEqual([b.id]);
    expect((await list('status=scheduled')).items.map((x) => x.id)).toEqual([c.id]);
    expect((await list('category=kultur')).items.map((x) => x.id)).toEqual([b.id]);
    expect((await list('q=100%25')).items.map((x) => x.id)).toEqual([a.id]);
    const p1 = await list('limit=2');
    expect(p1.nextCursor).toBe(b.id);
    expect((await list(`limit=2&cursor=${p1.nextCursor}`)).items.map((x) => x.id)).toEqual([a.id]);
    expect((await api(EDITOR, 'GET', '/cards?status=live')).status).toBe(400);
  });

  it('publish makes a card visible in /api/feed, unpublish hides it', async () => {
    const card = await create();
    expect(await feedIds()).not.toContain(card.id);
    const res = await api(EDITOR, 'POST', `/cards/${card.id}/publish`);
    expect(((await res.json()) as Card).status).toBe('published');
    expect(await feedIds()).toContain(card.id);
    expect(await getCard(env.DB, card.id)).not.toBeNull();
    await api(EDITOR, 'POST', `/cards/${card.id}/unpublish`);
    expect(await feedIds()).not.toContain(card.id);
    expect(await auditActions()).toEqual(['card.create', 'card.publish', 'card.unpublish']);
  });

  it('a scheduled card stays out of the feed until its time', async () => {
    const card = await create();
    const res = await api(EDITOR, 'POST', `/cards/${card.id}/publish`, { published_at: '2099-01-01T00:00:00.000Z' });
    expect(((await res.json()) as Card).published_at).toBe('2099-01-01T00:00:00Z');
    expect(await feedIds()).not.toContain(card.id);
    expect((await auditActions()).at(-1)).toBe('card.schedule');
    const bad = await api(EDITOR, 'POST', `/cards/${card.id}/publish`, { published_at: 'i morgen' });
    expect(bad.status).toBe(400);
  });

  it('editors delete drafts only; admins delete anything', async () => {
    const d = await create();
    const p = await create();
    await api(EDITOR, 'POST', `/cards/${p.id}/publish`);
    expect((await api(EDITOR, 'DELETE', `/cards/${p.id}`)).status).toBe(403);
    expect((await api(EDITOR, 'DELETE', `/cards/${d.id}`)).status).toBe(204);
    expect((await api(ADMIN, 'DELETE', `/cards/${p.id}`)).status).toBe(204);
    expect((await api(ADMIN, 'DELETE', `/cards/${p.id}`)).status).toBe(404);
    expect((await auditActions()).filter((a) => a === 'card.delete')).toHaveLength(2);
  });

  it('refuses callers who are not editors', async () => {
    expect((await api('stranger@example.com', 'GET', '/cards')).status).toBe(403);
  });
});
