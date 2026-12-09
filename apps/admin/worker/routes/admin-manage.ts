import { Hono } from 'hono';
import { CategoryInput, CategoryReorder, CategoryUpdate, EditorInput, EditorUpdate } from '@kort-nyhet/shared/admin-schema';
import { audit } from '../admin-db';
import { requireAdmin, type AdminEnv } from '../middleware/access';
import { jsonError } from '@kort-nyhet/shared/http';
import { body } from './admin-util';

/** Categories, editors and audit log, mounted at /api/admin. */
export const adminManage = new Hono<AdminEnv>();

const CAT_COLS = 'id, slug, name, sort_order, is_active';
type CatRow = { id: number; slug: string; name: string; sort_order: number; is_active: number };
const toCat = (r: CatRow) => ({ ...r, is_active: r.is_active === 1 });
const getCat = async (db: D1Database, id: number) => {
  const r = await db.prepare(`SELECT ${CAT_COLS} FROM categories WHERE id = ?`).bind(id).first<CatRow>();
  return r && toCat(r);
};
const catId = (raw: string) => (/^\d+$/.test(raw) ? Number(raw) : 0);
const isUnique = (e: unknown) => String(e).includes('UNIQUE');

// Any editor may read categories (the card form needs them, inactive ones too).
adminManage.get('/categories', async (c) => {
  const { results } = await c.env.DB
    .prepare(`SELECT ${CAT_COLS} FROM categories ORDER BY sort_order, id`).all<CatRow>();
  return c.json({ items: results.map(toCat) });
});

adminManage.use('/categories/*', requireAdmin());
adminManage.on(['POST', 'PUT', 'DELETE'], '/categories', requireAdmin());
adminManage.use('/editors', requireAdmin());
adminManage.use('/editors/*', requireAdmin());
adminManage.use('/audit', requireAdmin());

adminManage.post('/categories', async (c) => {
  const b = await body(c, CategoryInput);
  if (!b.ok) return b.res;
  const { slug, name, is_active } = b.data;
  const db = c.env.DB;
  const order = b.data.sort_order ??
    ((await db.prepare('SELECT max(sort_order) m FROM categories').first<{ m: number | null }>())?.m ?? 0) + 1;
  try {
    const [ins] = await db.batch([
      db.prepare('INSERT INTO categories (slug, name, sort_order, is_active) VALUES (?, ?, ?, ?) RETURNING id')
        .bind(slug, name, order, is_active ? 1 : 0),
      audit(db, c.get('editor').email, `category.create:${slug}`),
    ]);
    return c.json(await getCat(db, (ins.results[0] as { id: number }).id), 201);
  } catch (e) {
    if (isUnique(e)) return jsonError('slug_taken', 409);
    throw e;
  }
});

adminManage.post('/categories/reorder', async (c) => {
  const b = await body(c, CategoryReorder);
  if (!b.ok) return b.res;
  const db = c.env.DB;
  await db.batch([
    ...b.data.ids.map((id, i) => db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?').bind(i + 1, id)),
    audit(db, c.get('editor').email, 'category.reorder'),
  ]);
  return c.json({ ok: true });
});

adminManage.put('/categories/:id', async (c) => {
  const id = catId(c.req.param('id'));
  const b = await body(c, CategoryUpdate);
  if (!b.ok) return b.res;
  const db = c.env.DB;
  if (!(await getCat(db, id))) return jsonError('not_found', 404);
  const p = { ...b.data, is_active: b.data.is_active === undefined ? undefined : Number(b.data.is_active) };
  const keys = (['slug', 'name', 'sort_order', 'is_active'] as const).filter((k) => p[k] !== undefined);
  if (keys.length) {
    try {
      await db.batch([
        db.prepare(`UPDATE categories SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`)
          .bind(...keys.map((k) => p[k]), id),
        audit(db, c.get('editor').email, `category.update:${id}`),
      ]);
    } catch (e) {
      if (isUnique(e)) return jsonError('slug_taken', 409);
      throw e;
    }
  }
  return c.json(await getCat(db, id));
});

// A category that still has cards cannot be deleted; deactivate it instead.
adminManage.delete('/categories/:id', async (c) => {
  const id = catId(c.req.param('id'));
  const db = c.env.DB;
  if (!(await getCat(db, id))) return jsonError('not_found', 404);
  if (await db.prepare('SELECT 1 FROM cards WHERE category_id = ? LIMIT 1').bind(id).first()) {
    return jsonError('category_in_use', 409);
  }
  await db.batch([
    db.prepare('DELETE FROM categories WHERE id = ?').bind(id),
    audit(db, c.get('editor').email, `category.delete:${id}`),
  ]);
  return c.body(null, 204);
});

const findEd = (db: D1Database, email: string) =>
  db.prepare('SELECT email, role FROM editors WHERE lower(email) = ?').bind(email.toLowerCase())
    .first<{ email: string; role: string }>();

adminManage.get('/editors', async (c) => {
  const { results } = await c.env.DB
    .prepare('SELECT email, role, created_at FROM editors ORDER BY lower(email)').all();
  return c.json({ items: results });
});

adminManage.post('/editors', async (c) => {
  const b = await body(c, EditorInput);
  if (!b.ok) return b.res;
  const db = c.env.DB;
  if (await findEd(db, b.data.email)) return jsonError('editor_exists', 409);
  await db.batch([
    db.prepare('INSERT INTO editors (email, role) VALUES (?, ?)').bind(b.data.email, b.data.role),
    audit(db, c.get('editor').email, `editor.add:${b.data.email}:${b.data.role}`),
  ]);
  return c.json(await findEd(db, b.data.email), 201);
});

// Admins cannot change their own role or remove themselves, so there is always one admin left.
const isSelf = (c: { get: (k: 'editor') => { email: string } }, email: string) =>
  c.get('editor').email.toLowerCase() === email.toLowerCase();

adminManage.put('/editors/:email', async (c) => {
  const email = c.req.param('email');
  const b = await body(c, EditorUpdate);
  if (!b.ok) return b.res;
  if (isSelf(c, email)) return jsonError('cannot_change_self', 409);
  const db = c.env.DB;
  const ed = await findEd(db, email);
  if (!ed) return jsonError('not_found', 404);
  await db.batch([
    db.prepare('UPDATE editors SET role = ? WHERE email = ?').bind(b.data.role, ed.email),
    audit(db, c.get('editor').email, `editor.role:${ed.email}:${b.data.role}`),
  ]);
  return c.json(await findEd(db, email));
});

adminManage.delete('/editors/:email', async (c) => {
  const email = c.req.param('email');
  if (isSelf(c, email)) return jsonError('cannot_change_self', 409);
  const db = c.env.DB;
  const ed = await findEd(db, email);
  if (!ed) return jsonError('not_found', 404);
  await db.batch([
    db.prepare('DELETE FROM editors WHERE email = ?').bind(ed.email),
    audit(db, c.get('editor').email, `editor.remove:${ed.email}`),
  ]);
  return c.body(null, 204);
});

/** Last 200 audit rows, newest first, with the card's current headline (null once deleted); ?card_id= narrows to one card. */
const AUDIT_SQL = `SELECT a.id, a.at, a.email, a.action, a.card_id, c.headline
  FROM audit_log a LEFT JOIN cards c ON c.id = a.card_id`;
adminManage.get('/audit', async (c) => {
  const cardId = c.req.query('card_id');
  const stmt = cardId
    ? c.env.DB.prepare(`${AUDIT_SQL} WHERE a.card_id = ? ORDER BY a.id DESC LIMIT 200`).bind(cardId)
    : c.env.DB.prepare(`${AUDIT_SQL} ORDER BY a.id DESC LIMIT 200`);
  const { results } = await stmt.all();
  return c.json({ items: results });
});
