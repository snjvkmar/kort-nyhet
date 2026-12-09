import { Hono } from 'hono';
import { access, type AdminEnv } from '../middleware/access';

/** Mounted at /api/admin. Every route here needs a valid Access login and an editors row. */
export const adminRoutes = new Hono<AdminEnv>();

adminRoutes.use('*', access());

adminRoutes.get('/me', (c) => c.json(c.get('editor')));
