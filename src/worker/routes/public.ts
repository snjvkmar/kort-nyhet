import { Hono, type Context } from 'hono';
import { FeedQuery } from '../../shared/schema';
import { getCard, getFeed, listCategories } from '../db';

type Env_ = { Bindings: Env };

/** Shared edge cache lifetime for categories and feed. */
export const PUBLIC_CACHE_SECONDS = 30;

const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });

export const jsonError = (error: string, status: number) => json({ error }, status);

/**
 * Serve from caches.default (key = full URL) or build the response, cache it
 * for 30 s if it is a 200, and return it. Only GET requests are cached.
 */
async function cached(c: Context<Env_>, build: () => Promise<Response>): Promise<Response> {
  const cache = caches.default;
  const key = new Request(c.req.url, { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;

  const res = await build();
  if (res.status === 200) {
    res.headers.set('Cache-Control', `public, max-age=${PUBLIC_CACHE_SECONDS}`);
    c.executionCtx.waitUntil(cache.put(key, res.clone()));
  }
  return res;
}

export const publicRoutes = new Hono<Env_>();

publicRoutes.get('/api/categories', (c) =>
  cached(c, async () => json({ items: await listCategories(c.env.DB) })),
);

publicRoutes.get('/api/feed', (c) => {
  const parsed = FeedQuery.safeParse(c.req.query());
  if (!parsed.success) return jsonError('invalid_query', 400);
  const { category, cursor, limit } = parsed.data;
  return cached(c, async () =>
    json(await getFeed(c.env.DB, { categorySlug: category, cursor, limit })),
  );
});

publicRoutes.get('/api/cards/:id', async (c) => {
  const id = c.req.param('id');
  if (!/^[0-9A-HJKMNP-TV-Z]{26}$/.test(id)) return jsonError('not_found', 404);
  const card = await getCard(c.env.DB, id);
  return card ? json(card) : jsonError('not_found', 404);
});

// Image keys may contain slashes (e.g. "2026/12/abc.webp").
publicRoutes.get('/img/:key{.+}', async (c) => {
  const key = c.req.param('key');
  if (key.includes('..')) return jsonError('not_found', 404);
  const obj = await c.env.IMAGES.get(key);
  if (!obj) return jsonError('not_found', 404);

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/octet-stream');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', obj.httpEtag);
  return new Response(obj.body, { headers });
});
