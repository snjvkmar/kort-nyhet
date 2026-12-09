import { Hono, type Context } from 'hono';
import { getCard, getFeed, listCategories } from '@kort-nyhet/shared/db';
import { json, jsonError, serveImage } from '@kort-nyhet/shared/http';
import { FeedQuery } from '@kort-nyhet/shared/schema';

type Env_ = { Bindings: Env };

/** Shared edge cache lifetime for categories and feed. */
export const PUBLIC_CACHE_SECONDS = 30;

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

publicRoutes.get('/img/:key{.+}', serveImage);
