import { Hono } from 'hono';
import { adminRoutes } from './routes/admin';
import { jsonError, publicRoutes } from './routes/public';

const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => c.json({ ok: true }));
app.route('/', publicRoutes);
app.route('/api/admin', adminRoutes);

const isNavigation = (req: Request) =>
  req.method === 'GET' &&
  (req.headers.get('Sec-Fetch-Mode') === 'navigate' ||
    (req.headers.get('Accept') ?? '').includes('text/html'));

// Admin SPA: any navigation under /admin gets admin/index.html.
app.on('GET', ['/admin', '/admin/*'], (c) => {
  if (!isNavigation(c.req.raw)) return c.env.ASSETS.fetch(c.req.raw);
  return c.env.ASSETS.fetch(new URL('/admin/', c.req.url));
});

app.all('/api/*', () => jsonError('not_found', 404));
app.all('/img/*', () => jsonError('not_found', 404));

app.onError((err) => {
  console.error(err);
  return jsonError('internal_error', 500);
});

// Everything else falls through to static assets.
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
