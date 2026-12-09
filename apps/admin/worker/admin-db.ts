import type { AdminCardList, AdminCardQuery, CardCreate, CardUpdate } from '@kort-nyhet/shared/admin-schema';
import type { Card } from '@kort-nyhet/shared/schema';
import { CARD_COLS, nowIso } from '@kort-nyhet/shared/db';
import { ulid } from './ulid';

/** Audit row statement; run it in the same batch as the write it records. */
export const audit = (db: D1Database, email: string, action: string, cardId: string | null = null) =>
  db.prepare('INSERT INTO audit_log (email, action, card_id) VALUES (?, ?, ?)').bind(email, action, cardId);

const FILTERS: Record<string, string> = {
  draft: "c.status = 'draft'",
  archived: "c.status = 'archived'",
  published: "c.status = 'published' AND c.published_at <= ?",
  scheduled: "c.status = 'published' AND c.published_at > ?",
};

/** Editor card list: every status, newest created first; cursor = last id (ULIDs sort by time). */
export async function listAdminCards(db: D1Database, q: AdminCardQuery, now = new Date()): Promise<AdminCardList> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (q.status) {
    where.push(FILTERS[q.status]);
    if (q.status === 'published' || q.status === 'scheduled') params.push(nowIso(now));
  }
  if (q.category) {
    where.push('c.category_id = (SELECT id FROM categories WHERE slug = ?)');
    params.push(q.category);
  }
  if (q.q) {
    where.push("c.headline LIKE ? ESCAPE '\\'");
    params.push(`%${q.q.replace(/[\\%_]/g, (m) => '\\' + m)}%`);
  }
  if (q.cursor) {
    where.push('c.id < ?');
    params.push(q.cursor);
  }
  const sql = `SELECT ${CARD_COLS} FROM cards c ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY c.id DESC LIMIT ?`;
  const { results } = await db.prepare(sql).bind(...params, q.limit + 1).all<Card>();
  const hasMore = results.length > q.limit;
  const items = hasMore ? results.slice(0, q.limit) : results;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

export const getAnyCard = (db: D1Database, id: string) =>
  db.prepare(`SELECT ${CARD_COLS} FROM cards c WHERE c.id = ?`).bind(id).first<Card>();

export const categoryExists = async (db: D1Database, id: number) =>
  (await db.prepare('SELECT 1 FROM categories WHERE id = ?').bind(id).first()) !== null;

const FIELDS = ['category_id', 'headline', 'summary', 'image_key', 'image_alt',
  'source_name', 'source_url', 'teaser', 'author'] as const;

export async function createCard(db: D1Database, input: CardCreate, email: string): Promise<Card> {
  const id = ulid();
  const now = nowIso();
  await db.batch([
    db.prepare(`INSERT INTO cards (id, ${FIELDS.join(', ')}, status, created_by, created_at, updated_at)
      VALUES (?, ${FIELDS.map(() => '?').join(', ')}, 'draft', ?, ?, ?)`)
      .bind(id, ...FIELDS.map((f) => input[f] ?? null), email, now, now),
    audit(db, email, 'card.create', id),
  ]);
  return (await getAnyCard(db, id))!;
}

export async function updateCard(db: D1Database, id: string, patch: CardUpdate, email: string) {
  const keys = FIELDS.filter((f) => patch[f] !== undefined);
  const sets = [...keys.map((k) => `${k} = ?`), 'updated_at = ?'];
  await db.batch([
    db.prepare(`UPDATE cards SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...keys.map((k) => patch[k] ?? null), nowIso(), id),
    audit(db, email, 'card.update', id),
  ]);
  return (await getAnyCard(db, id))!;
}

export async function setCardStatus(
  db: D1Database, id: string, status: 'published' | 'draft', publishedAt: string | null, email: string,
) {
  const action = status === 'draft' ? 'card.unpublish' : publishedAt! > nowIso() ? 'card.schedule' : 'card.publish';
  await db.batch([
    status === 'published'
      ? db.prepare("UPDATE cards SET status = 'published', published_at = ?, updated_at = ? WHERE id = ?")
          .bind(publishedAt, nowIso(), id)
      : db.prepare("UPDATE cards SET status = 'draft', updated_at = ? WHERE id = ?").bind(nowIso(), id),
    audit(db, email, action, id),
  ]);
  return (await getAnyCard(db, id))!;
}

export async function deleteCard(db: D1Database, id: string, email: string) {
  await db.batch([db.prepare('DELETE FROM cards WHERE id = ?').bind(id), audit(db, email, 'card.delete', id)]);
}
