import { Hono } from 'hono';
import { AdminCardQuery, CardCreate, CardUpdate, PublishInput, ULID_RE } from '@kort-nyhet/shared/admin-schema';
import {
  categoryExists, createCard, deleteCard, getAnyCard, listAdminCards, setCardStatus, updateCard,
} from '../admin-db';
import { nowIso } from '@kort-nyhet/shared/db';
import type { AdminEnv } from '../middleware/access';
import { jsonError } from '@kort-nyhet/shared/http';
import { body } from './admin-util';

/** Card routes for any editor, mounted at /api/admin/cards behind access(). */
export const adminCards = new Hono<AdminEnv>();

const badCategory = () => jsonError('unknown_category', 400);

adminCards.get('/', async (c) => {
  const q = AdminCardQuery.safeParse(c.req.query());
  if (!q.success) return jsonError('invalid_query', 400);
  return c.json(await listAdminCards(c.env.DB, q.data));
});

// Every :id route 404s on a malformed or unknown id before doing anything else.
adminCards.use('/:id/*', async (c, next) => {
  if (!ULID_RE.test(c.req.param('id') ?? '')) return jsonError('not_found', 404);
  await next();
});
adminCards.use('/:id', async (c, next) => {
  if (!ULID_RE.test(c.req.param('id') ?? '')) return jsonError('not_found', 404);
  await next();
});

adminCards.get('/:id', async (c) => {
  const card = await getAnyCard(c.env.DB, c.req.param('id'));
  return card ? c.json(card) : jsonError('not_found', 404);
});

adminCards.post('/', async (c) => {
  const b = await body(c, CardCreate);
  if (!b.ok) return b.res;
  if (!(await categoryExists(c.env.DB, b.data.category_id))) return badCategory();
  return c.json(await createCard(c.env.DB, b.data, c.get('editor').email), 201);
});

adminCards.put('/:id', async (c) => {
  const id = c.req.param('id');
  const b = await body(c, CardUpdate);
  if (!b.ok) return b.res;
  if (!(await getAnyCard(c.env.DB, id))) return jsonError('not_found', 404);
  if (b.data.category_id !== undefined && !(await categoryExists(c.env.DB, b.data.category_id))) {
    return badCategory();
  }
  return c.json(await updateCard(c.env.DB, id, b.data, c.get('editor').email));
});

// Editors may delete drafts only; admins may delete any card.
adminCards.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const card = await getAnyCard(c.env.DB, id);
  if (!card) return jsonError('not_found', 404);
  const editor = c.get('editor');
  if (card.status !== 'draft' && editor.role !== 'admin') return jsonError('forbidden', 403);
  await deleteCard(c.env.DB, id, editor.email);
  return c.body(null, 204);
});

adminCards.post('/:id/publish', async (c) => {
  const id = c.req.param('id');
  const b = await body(c, PublishInput);
  if (!b.ok) return b.res;
  if (!(await getAnyCard(c.env.DB, id))) return jsonError('not_found', 404);
  const at = b.data.published_at ?? nowIso();
  return c.json(await setCardStatus(c.env.DB, id, 'published', at, c.get('editor').email));
});

adminCards.post('/:id/unpublish', async (c) => {
  const id = c.req.param('id');
  if (!(await getAnyCard(c.env.DB, id))) return jsonError('not_found', 404);
  return c.json(await setCardStatus(c.env.DB, id, 'draft', null, c.get('editor').email));
});
