import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { getCard, getFeed, listCategories } from '@kort-nyhet/shared/db';
import { CardInput, countWords } from '@kort-nyhet/shared/schema';

const NOW = new Date('2026-12-09T12:00:00Z');
const B = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const id = (n: number) => '01JF' + B[Math.floor(n / 32) % 32] + B[n % 32] + '0'.repeat(20);
const minsAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString().slice(0, 19) + 'Z';

async function insert(n: number, cat: number, status: string, publishedAt: string | null) {
  await env.DB.prepare(
    `INSERT INTO cards (id, category_id, headline, summary, source_name, source_url, status, published_at, created_by)
     VALUES (?, ?, ?, 'Sammendrag', 'Kilde', 'https://example.com/a', ?, ?, 'dev@example.com')`,
  ).bind(id(n), cat, `Sak ${n}`, status, publishedAt).run();
}

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM cards'),
    env.DB.prepare('DELETE FROM categories'),
    env.DB.prepare(`INSERT INTO categories (id, slug, name, sort_order, is_active) VALUES
      (1, 'sport', 'Sport', 20, 1), (2, 'kultur', 'Kultur', 10, 1), (3, 'gammel', 'Gammel', 30, 0)`),
  ]);
  // 25 published sport/kultur cards, with two sharing a timestamp to test the id tie-break.
  for (let n = 1; n <= 25; n++) await insert(n, n % 2 ? 1 : 2, 'published', minsAgo(n === 2 ? 1 : n));
  await insert(100, 1, 'draft', minsAgo(5));
  await insert(101, 1, 'published', minsAgo(-60)); // scheduled
  await insert(102, 1, 'archived', minsAgo(5));
  await insert(103, 3, 'published', minsAgo(5)); // inactive category
});

describe('getFeed', () => {
  it('pages newest first with a cursor and no gaps or repeats', async () => {
    const p1 = await getFeed(env.DB, { limit: 20, now: NOW });
    expect(p1.items).toHaveLength(20);
    expect(p1.nextCursor).not.toBeNull();
    const p2 = await getFeed(env.DB, { limit: 20, cursor: p1.nextCursor!, now: NOW });
    expect(p2.items).toHaveLength(5);
    expect(p2.nextCursor).toBeNull();

    const all = [...p1.items, ...p2.items];
    expect(new Set(all.map((c) => c.id)).size).toBe(25);
    const keys = all.map((c) => `${c.published_at}|${c.id}`);
    expect(keys).toEqual([...keys].sort().reverse());
  });

  it('excludes drafts, archived, scheduled and inactive-category cards', async () => {
    const { items: cards } = await getFeed(env.DB, { limit: 50, now: NOW });
    const ids = cards.map((c) => c.id);
    for (const n of [100, 101, 102, 103]) expect(ids).not.toContain(id(n));
    expect(cards.every((c) => c.status === 'published')).toBe(true);
  });

  it('shows a scheduled card once its time has passed', async () => {
    const later = new Date(NOW.getTime() + 2 * 3600_000);
    const { items: cards } = await getFeed(env.DB, { limit: 50, now: later });
    expect(cards[0].id).toBe(id(101));
  });

  it('filters by category slug', async () => {
    const { items: cards } = await getFeed(env.DB, { categorySlug: 'kultur', limit: 50, now: NOW });
    expect(cards).toHaveLength(12);
    expect(cards.every((c) => c.category_id === 2)).toBe(true);
  });
});

describe('getCard and listCategories', () => {
  it('returns visible cards only', async () => {
    expect((await getCard(env.DB, id(3), NOW))?.headline).toBe('Sak 3');
    expect(await getCard(env.DB, id(100), NOW)).toBeNull();
    expect(await getCard(env.DB, id(101), NOW)).toBeNull();
  });

  it('lists active categories in sort order', async () => {
    const cats = await listCategories(env.DB);
    expect(cats.map((c) => c.slug)).toEqual(['kultur', 'sport']);
    expect(cats[0].is_active).toBe(true);
  });
});

describe('CardInput', () => {
  const base = { category_id: 1, headline: 'H', summary: 'S', source_name: 'K', source_url: 'https://a.no/x' };
  it('accepts a valid card and normalises published_at', () => {
    const r = CardInput.parse({ ...base, published_at: '2026-12-09T10:00:00.123Z' });
    expect(r.published_at).toBe('2026-12-09T10:00:00Z');
    expect(r.status).toBe('draft');
  });
  it('rejects http URLs and long headlines', () => {
    expect(CardInput.safeParse({ ...base, source_url: 'http://a.no' }).success).toBe(false);
    expect(CardInput.safeParse({ ...base, headline: 'x'.repeat(71) }).success).toBe(false);
  });
  it('counts words and caps the summary at 50', () => {
    expect(countWords('  Ny bru\nåpner  i dag ')).toBe(5);
    expect(CardInput.safeParse({ ...base, summary: 'ord '.repeat(51) }).success).toBe(false);
  });
});
