import { FEED_DEFAULT_LIMIT, FEED_MAX_LIMIT, type Card, type Category, type FeedResponse } from '../shared/schema';

/** Current time in the stored format (ISO UTC, second precision). */
export const nowIso = (d = new Date()) => d.toISOString().slice(0, 19) + 'Z';

export const CARD_COLS = `c.id, c.category_id, c.headline, c.summary, c.image_key, c.image_alt, c.source_name,
  c.source_url, c.teaser, c.author, c.status, c.published_at, c.created_by, c.created_at, c.updated_at`;

// Readers only see published cards whose time has come, in active categories.
const VISIBLE = `c.status = 'published' AND c.published_at IS NOT NULL AND c.published_at <= ?
  AND c.category_id IN (SELECT id FROM categories WHERE is_active = 1)`;

type CategoryRow = Omit<Category, 'is_active'> & { is_active: number };

export async function listCategories(db: D1Database): Promise<Category[]> {
  const { results } = await db
    .prepare('SELECT id, slug, name, sort_order, is_active FROM categories WHERE is_active = 1 ORDER BY sort_order, id')
    .all<CategoryRow>();
  return results.map((r) => ({ ...r, is_active: r.is_active === 1 }));
}

export const encodeCursor = (c: Pick<Card, 'published_at' | 'id'>) => `${c.published_at}|${c.id}`;

export function decodeCursor(cursor: string): { publishedAt: string; id: string } | null {
  const i = cursor.lastIndexOf('|');
  if (i <= 0) return null;
  return { publishedAt: cursor.slice(0, i), id: cursor.slice(i + 1) };
}

export interface FeedOptions {
  categorySlug?: string;
  cursor?: string;
  limit?: number;
  now?: Date;
}

/** Newest first; keyset pagination on (published_at, id). */
export async function getFeed(db: D1Database, opts: FeedOptions = {}): Promise<FeedResponse> {
  const limit = Math.min(Math.max(opts.limit ?? FEED_DEFAULT_LIMIT, 1), FEED_MAX_LIMIT);
  const where = [VISIBLE];
  const params: unknown[] = [nowIso(opts.now)];

  if (opts.categorySlug) {
    where.push('c.category_id = (SELECT id FROM categories WHERE slug = ? AND is_active = 1)');
    params.push(opts.categorySlug);
  }
  const cur = opts.cursor ? decodeCursor(opts.cursor) : null;
  if (cur) {
    where.push('(c.published_at < ? OR (c.published_at = ? AND c.id < ?))');
    params.push(cur.publishedAt, cur.publishedAt, cur.id);
  }

  const sql = `SELECT ${CARD_COLS} FROM cards c WHERE ${where.join(' AND ')}
    ORDER BY c.published_at DESC, c.id DESC LIMIT ?`;
  const { results } = await db.prepare(sql).bind(...params, limit + 1).all<Card>();

  const hasMore = results.length > limit;
  const items = hasMore ? results.slice(0, limit) : results;
  return { items, nextCursor: hasMore ? encodeCursor(items[items.length - 1]) : null };
}

/** A single card, only if readers may see it. */
export async function getCard(db: D1Database, id: string, now = new Date()): Promise<Card | null> {
  return db
    .prepare(`SELECT ${CARD_COLS} FROM cards c WHERE c.id = ? AND ${VISIBLE}`)
    .bind(id, nowIso(now))
    .first<Card>();
}
