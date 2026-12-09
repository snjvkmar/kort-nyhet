import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { sniffMatches } from '../src/worker/routes/admin-uploads';
import { ADMIN, EDITOR, api, auditActions, draft, resetDb } from './admin-helpers';

beforeEach(resetDb);

type Items<T> = { items: T[] };
const slugs = async () =>
  ((await (await api(EDITOR, 'GET', '/categories')).json()) as Items<{ slug: string }>).items.map((c) => c.slug);

describe('admin-only routes', () => {
  it.each([
    ['POST', '/categories', { slug: 'x', name: 'X' }],
    ['PUT', '/categories/1', { name: 'X' }],
    ['DELETE', '/categories/1', undefined],
    ['POST', '/categories/reorder', { ids: [2, 1] }],
    ['GET', '/editors', undefined],
    ['POST', '/editors', { email: 'a@b.no' }],
    ['DELETE', `/editors/${ADMIN}`, undefined],
    ['GET', '/audit', undefined],
  ])('%s %s is 403 for role editor', async (m, path, body) => {
    expect((await api(EDITOR, m, path, body)).status).toBe(403);
  });
});

describe('categories', () => {
  it('editors can read all categories, inactive included', async () => {
    await env.DB.prepare("INSERT INTO categories (slug, name, sort_order, is_active) VALUES ('gml', 'Gml', 9, 0)").run();
    expect(await slugs()).toEqual(['sport', 'kultur', 'gml']);
  });

  it('create, rename, deactivate, reorder and delete', async () => {
    const res = await api(ADMIN, 'POST', '/categories', { slug: 'helse', name: 'Helse' });
    expect(res.status).toBe(201);
    const cat = (await res.json()) as { id: number; sort_order: number; is_active: boolean };
    expect(cat).toMatchObject({ sort_order: 3, is_active: true });
    expect((await api(ADMIN, 'POST', '/categories', { slug: 'helse', name: 'Dup' })).status).toBe(409);
    expect((await api(ADMIN, 'POST', '/categories', { slug: 'Bad Slug', name: 'X' })).status).toBe(400);

    const upd = await api(ADMIN, 'PUT', `/categories/${cat.id}`, { name: 'Helse og liv', is_active: false });
    expect(await upd.json()).toMatchObject({ name: 'Helse og liv', is_active: false });

    await api(ADMIN, 'POST', '/categories/reorder', { ids: [cat.id, 2, 1] });
    expect(await slugs()).toEqual(['helse', 'kultur', 'sport']);

    expect((await api(ADMIN, 'DELETE', `/categories/${cat.id}`)).status).toBe(204);
    expect((await api(ADMIN, 'DELETE', `/categories/${cat.id}`)).status).toBe(404);
    expect(await auditActions()).toEqual([
      'category.create:helse', `category.update:${cat.id}`, 'category.reorder', `category.delete:${cat.id}`,
    ]);
  });

  it('refuses to delete a category that has cards', async () => {
    await api(EDITOR, 'POST', '/cards', draft);
    expect((await api(ADMIN, 'DELETE', '/categories/1')).status).toBe(409);
  });
});

describe('editors', () => {
  it('add, change role, remove; email lowercased', async () => {
    const res = await api(ADMIN, 'POST', '/editors', { email: ' Ny@Example.com ' });
    expect(await res.json()).toEqual({ email: 'ny@example.com', role: 'editor' });
    expect((await api(ADMIN, 'POST', '/editors', { email: 'NY@example.com' })).status).toBe(409);
    expect((await api(ADMIN, 'POST', '/editors', { email: 'ikke-epost' })).status).toBe(400);
    const put = await api(ADMIN, 'PUT', '/editors/ny@example.com', { role: 'admin' });
    expect(await put.json()).toEqual({ email: 'ny@example.com', role: 'admin' });
    expect((await api(ADMIN, 'DELETE', '/editors/ny@example.com')).status).toBe(204);
    const list = (await (await api(ADMIN, 'GET', '/editors')).json()) as Items<{ email: string }>;
    expect(list.items.map((e) => e.email)).toEqual([ADMIN, EDITOR]);
  });

  it('an admin cannot demote or remove themselves', async () => {
    expect((await api(ADMIN, 'PUT', `/editors/${ADMIN}`, { role: 'editor' })).status).toBe(409);
    expect((await api(ADMIN, 'DELETE', `/editors/${ADMIN.toUpperCase()}`)).status).toBe(409);
  });
});

describe('audit', () => {
  it('returns the newest 200 rows, optionally for one card', async () => {
    const stmts = Array.from({ length: 205 }, (_, i) =>
      env.DB.prepare('INSERT INTO audit_log (email, action, card_id) VALUES (?, ?, ?)').bind(ADMIN, `a${i}`, i === 0 ? 'C1' : null));
    await env.DB.batch(stmts);
    const all = (await (await api(ADMIN, 'GET', '/audit')).json()) as Items<{ action: string }>;
    expect(all.items).toHaveLength(200);
    expect(all.items[0].action).toBe('a204');
    const one = (await (await api(ADMIN, 'GET', '/audit?card_id=C1')).json()) as Items<{ action: string }>;
    expect(one.items.map((r) => r.action)).toEqual(['a0']);
  });

  it('adds the card headline, or null once the card is deleted', async () => {
    const card = (await (await api(ADMIN, 'POST', '/cards', draft)).json()) as { id: string };
    type Row = { action: string; card_id: string | null; headline: string | null };
    const rows = async () => ((await (await api(ADMIN, 'GET', '/audit')).json()) as Items<Row>).items;
    expect((await rows())[0]).toMatchObject({ action: 'card.create', card_id: card.id, headline: draft.headline });
    await api(ADMIN, 'DELETE', `/cards/${card.id}`);
    expect((await rows()).map((r) => r.headline)).toEqual([null, null]);
  });
});

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0];
const upload = (bytes: number[] | Uint8Array, type: string) => {
  const fd = new FormData();
  fd.append('file', new File([new Uint8Array(bytes)], 'bilde', { type }));
  return api(EDITOR, 'POST', '/uploads', fd);
};

describe('uploads', () => {
  it('stores a valid image in R2 under yyyy/mm/{ulid}.ext', async () => {
    const res = await upload(PNG, 'image/png');
    expect(res.status).toBe(201);
    const { image_key } = (await res.json()) as { image_key: string };
    expect(image_key).toMatch(/^\d{4}\/\d{2}\/[0-9A-HJKMNP-TV-Z]{26}\.png$/);
    const obj = await env.IMAGES.get(image_key);
    expect(obj?.httpMetadata?.contentType).toBe('image/png');
    expect((await auditActions())[0]).toBe(`upload:${image_key}`);
  });

  it('rejects wrong types, mismatched bytes, missing file and > 2 MB', async () => {
    expect((await upload(PNG, 'image/gif')).status).toBe(415);
    expect((await upload([1, 2, 3, 4], 'image/png')).status).toBe(415);
    expect((await api(EDITOR, 'POST', '/uploads', new FormData())).status).toBe(400);
    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(PNG);
    expect((await upload(big, 'image/png')).status).toBe(413);
  });

  it('sniffs webp and jpeg signatures', () => {
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(sniffMatches('image/webp', webp)).toBe(true);
    expect(sniffMatches('image/jpeg', new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(sniffMatches('image/jpeg', webp)).toBe(false);
  });
});
