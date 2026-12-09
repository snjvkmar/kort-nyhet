import { Hono } from 'hono';
import { jsonError, serveImage } from '@kort-nyhet/shared/http';
import { adminRoutes } from './routes/admin';

/**
 * Admin Worker (kort-nyhet-admin). In production its whole workers.dev address sits
 * behind Cloudflare Access; /api/admin/* also verifies the Access JWT itself.
 */
const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => c.json({ ok: true }));
app.route('/api/admin', adminRoutes);
// Same R2 bucket as the reader, so the editor preview can show uploaded images.
app.get('/img/:key{.+}', serveImage);

app.all('/api/*', () => jsonError('not_found', 404));
app.all('/img/*', () => jsonError('not_found', 404));

app.onError((err) => {
  console.error(err);
  return jsonError('internal_error', 500);
});

// Everything else is the admin SPA (assets, with the SPA fallback to index.html).
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
