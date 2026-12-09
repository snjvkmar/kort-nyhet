import { env, exports } from 'cloudflare:workers';
import app from '../src/worker/index';

export const ADMIN = 'dev@example.com';
export const EDITOR = 'red@example.com';

/** Call /api/admin as `who` through the localhost dev bypass. */
export function api(who: string, method: string, path: string, body?: unknown) {
  const init: RequestInit = { method };
  if (body instanceof FormData || typeof body === 'string') init.body = body;
  else if (body !== undefined) {
    init.body = JSON.stringify(body);
    init.headers = { 'Content-Type': 'application/json' };
  }
  const e = { ...env, ENVIRONMENT: 'dev', DEV_EDITOR_EMAIL: who } as unknown as Env;
  return app.request(`http://localhost/api/admin${path}`, init, e);
}

/** Public endpoints through the real Worker entry (with the 30 s cache). */
export const pub = (path: string) => exports.default.fetch(`https://example.com${path}`);

export async function resetDb() {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM cards'),
    env.DB.prepare('DELETE FROM categories'),
    env.DB.prepare('DELETE FROM editors'),
    env.DB.prepare('DELETE FROM audit_log'),
    env.DB.prepare(`INSERT INTO categories (id, slug, name, sort_order, is_active) VALUES
      (1, 'sport', 'Sport', 1, 1), (2, 'kultur', 'Kultur', 2, 1)`),
    env.DB.prepare(`INSERT INTO editors (email, role) VALUES ('${ADMIN}', 'admin'), ('${EDITOR}', 'editor')`),
  ]);
}

export const draft = {
  category_id: 1,
  headline: 'Ny bru åpner',
  summary: 'Brua kutter reisetiden med ti minutter.',
  source_name: 'Kilde',
  source_url: 'https://example.com/a',
};

export async function auditActions() {
  const { results } = await env.DB.prepare('SELECT action FROM audit_log ORDER BY id').all<{ action: string }>();
  return results.map((r) => r.action);
}
