import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { jsonError } from '@kort-nyhet/shared/http';

export type Role = 'editor' | 'admin';
export type Editor = { email: string; role: Role };
export type AdminEnv = { Bindings: Env; Variables: { editor: Editor } };

/** Header Cloudflare Access adds to every request it lets through. */
export const ACCESS_HEADER = 'Cf-Access-Jwt-Assertion';

/** "https://team.cloudflareaccess.com/" -> "team.cloudflareaccess.com" */
export const normalizeTeamDomain = (raw: string) =>
  raw.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');

// One JWKS fetcher per team domain, kept for the isolate's lifetime so keys are cached.
const jwksByDomain = new Map<string, JWTVerifyGetKey>();
function teamKeys(domain: string): JWTVerifyGetKey {
  let keys = jwksByDomain.get(domain);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`https://${domain}/cdn-cgi/access/certs`));
    jwksByDomain.set(domain, keys);
  }
  return keys;
}

/**
 * Verify an Access JWT (signature, issuer, audience, expiry) and return the
 * lowercased email claim, or null if the token is invalid or has no email
 * (service tokens carry no email).
 */
export async function verifyAccessJwt(token: string, env: Env): Promise<string | null> {
  const domain = normalizeTeamDomain(env.ACCESS_TEAM_DOMAIN ?? '');
  const aud = (env.ACCESS_AUD ?? '').trim();
  if (!domain || !aud || domain.startsWith('REPLACE') || aud.startsWith('REPLACE')) {
    console.error('Access is not configured: set ACCESS_TEAM_DOMAIN and ACCESS_AUD');
    return null;
  }
  try {
    const { payload } = await jwtVerify(token, teamKeys(domain), {
      issuer: `https://${domain}`,
      audience: aud,
      algorithms: ['RS256'],
    });
    return typeof payload.email === 'string' && payload.email.includes('@')
      ? payload.email.toLowerCase()
      : null;
  } catch {
    return null;
  }
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Dev bypass: DEV_EDITOR_EMAIL is honoured only when ENVIRONMENT is "dev" and
 * the request is to localhost. It is not in wrangler.jsonc (only .dev.vars),
 * so a deploy never carries it.
 */
export function devEditorEmail(env: Env, url: string): string | null {
  const email = (env as { DEV_EDITOR_EMAIL?: string }).DEV_EDITOR_EMAIL?.trim().toLowerCase();
  if (!email || (env.ENVIRONMENT as string) !== 'dev') return null;
  return LOCAL_HOSTS.has(new URL(url).hostname) ? email : null;
}

export async function findEditor(db: D1Database, email: string): Promise<Editor | null> {
  return db
    .prepare('SELECT email, role FROM editors WHERE lower(email) = ?')
    .bind(email.toLowerCase())
    .first<Editor>();
}

/** 401 without a valid Access token, 403 when the email is not an editor. */
export const access = () =>
  createMiddleware<AdminEnv>(async (c, next) => {
    const token = c.req.header(ACCESS_HEADER);
    const email = token
      ? await verifyAccessJwt(token, c.env)
      : devEditorEmail(c.env, c.req.url);
    if (!email) return jsonError('unauthorized', 401);

    const editor = await findEditor(c.env.DB, email);
    if (!editor) return jsonError('forbidden', 403);

    c.set('editor', editor);
    await next();
    c.res.headers.set('Cache-Control', 'private, no-store');
  });

/** Use after access() on routes for the admin role only. */
export const requireAdmin = () =>
  createMiddleware<AdminEnv>(async (c, next) => {
    if (c.get('editor')?.role !== 'admin') return jsonError('forbidden', 403);
    await next();
  });
