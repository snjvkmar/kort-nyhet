import { env, exports } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Card, Category, FeedResponse } from '@kort-nyhet/shared/schema';

const B = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const id = (n: number) => '01JG' + B[Math.floor(n / 32) % 32] + B[n % 32] + '0'.repeat(20);
const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString().slice(0, 19) + 'Z';
const get = (path: string) => exports.default.fetch(`https://example.com${path}`);

// Each test uses a distinct URL: categories and feed are cached 30 s by full URL.
let run = 0;
const u = () => `&t=${++run}`;

async function insert(n: number, cat: number, status: string, publishedAt: string) {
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
  for (let n = 1; n <= 5; n++) await insert(n, n % 2 ? 1 : 2, 'published', minsAgo(n));
  await insert(50, 1, 'draft', minsAgo(5));
  await insert(51, 1, 'published', minsAgo(-60)); // scheduled
});

describe('GET /api/categories', () => {
  it('lists active categories in order, with a 30 s cache header', async () => {
    const res = await get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=30');
    const { items } = (await res.json()) as { items: Category[] };
    expect(items.map((c) => c.slug)).toEqual(['kultur', 'sport']);
  });
});

describe('GET /api/feed', () => {
  it('returns {items, nextCursor} newest first and pages with the cursor', async () => {
    const res = await get(`/api/feed?limit=3${u()}`);
    expect(res.status).toBe(200);
    const p1 = (await res.json()) as FeedResponse;
    expect(p1.items.map((c) => c.id)).toEqual([id(1), id(2), id(3)]);
    expect(p1.nextCursor).toBe(`${p1.items[2].published_at}|${id(3)}`);

    const p2 = (await (await get(`/api/feed?limit=3&cursor=${encodeURIComponent(p1.nextCursor!)}${u()}`)).json()) as FeedResponse;
    expect(p2.items.map((c) => c.id)).toEqual([id(4), id(5)]);
    expect(p2.nextCursor).toBeNull();
  });

  it('filters by category and hides drafts and scheduled cards', async () => {
    const { items } = (await (await get(`/api/feed?category=sport${u()}`)).json()) as FeedResponse;
    expect(items.map((c) => c.id)).toEqual([id(1), id(3), id(5)]);
  });

  it('serves a cached copy for 30 s', async () => {
    const url = `/api/feed?category=kultur${u()}`;
    const first = (await (await get(url)).json()) as FeedResponse;
    await insert(6, 2, 'published', minsAgo(0));
    const again = (await (await get(url)).json()) as FeedResponse;
    expect(again).toEqual(first);
  });

  it.each(['limit=0', 'limit=500', 'limit=abc', 'category=Bad%20Slug', 'cursor=nope'])(
    'rejects bad query %s with 400',
    async (q) => {
      const res = await get(`/api/feed?${q}`);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'invalid_query' });
    },
  );
});

describe('GET /api/cards/:id', () => {
  it('returns a visible card', async () => {
    const res = await get(`/api/cards/${id(2)}`);
    expect(res.status).toBe(200);
    expect(((await res.json()) as Card).headline).toBe('Sak 2');
  });

  it.each([['draft', id(50)], ['scheduled', id(51)], ['unknown', id(99)], ['malformed', 'abc']])(
    '404s for a %s card',
    async (_, cardId) => {
      const res = await get(`/api/cards/${cardId}`);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'not_found' });
    },
  );
});

describe('GET /img/:key', () => {
  it('streams the object with content-type and immutable caching', async () => {
    await env.IMAGES.put('2026/12/test.webp', new Uint8Array([1, 2, 3]), {
      httpMetadata: { contentType: 'image/webp' },
    });
    const res = await get('/img/2026/12/test.webp');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([1, 2, 3]);
  });

  it('404s for a missing image', async () => {
    const res = await get('/img/missing.webp');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });
});

describe('unknown API routes', () => {
  it('return JSON 404', async () => {
    const res = await get('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found' });
  });
});
