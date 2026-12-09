import { Hono } from 'hono';
import { jsonError } from '@kort-nyhet/shared/http';
import { publicRoutes } from './routes/public';

/** Reader Worker (kort-nyhet): public API, images from R2, and the reader PWA assets. */
const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => c.json({ ok: true }));
app.route('/', publicRoutes);

app.all('/api/*', () => jsonError('not_found', 404));
app.all('/img/*', () => jsonError('not_found', 404));

app.onError((err) => {
  console.error(err);
  return jsonError('internal_error', 500);
});

// Everything else falls through to static assets (SPA fallback to index.html).
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
