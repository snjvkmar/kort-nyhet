import { Hono } from 'hono';

const app = new Hono<{ Bindings: Env }>();

app.get('/api/health', (c) => c.json({ ok: true }));

const isNavigation = (req: Request) =>
  req.method === 'GET' &&
  (req.headers.get('Sec-Fetch-Mode') === 'navigate' ||
    (req.headers.get('Accept') ?? '').includes('text/html'));

// Admin SPA: any navigation under /admin gets admin/index.html.
app.on('GET', ['/admin', '/admin/*'], (c) => {
  if (!isNavigation(c.req.raw)) return c.env.ASSETS.fetch(c.req.raw);
  return c.env.ASSETS.fetch(new URL('/admin/', c.req.url));
});

app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));

// Everything else (incl. /img/* until prompt 4) falls through to static assets.
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
