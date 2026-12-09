import { env } from 'cloudflare:workers';
import { Hono } from 'hono';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/worker/index';
import { access, normalizeTeamDomain, requireAdmin, type AdminEnv } from '../src/worker/middleware/access';

const TEAM = 'test.cloudflareaccess.com';
const AUD = 'test-aud-tag';
const CERTS = `https://${TEAM}/cdn-cgi/access/certs`;
const testEnv = (extra: Record<string, string> = {}) =>
  ({ ...env, ACCESS_TEAM_DOMAIN: `https://${TEAM}/`, ACCESS_AUD: AUD, ...extra }) as unknown as Env;

let good: CryptoKey;
let other: CryptoKey;
let jwks: unknown;

beforeAll(async () => {
  const kp = await generateKeyPair('RS256', { extractable: true });
  good = kp.privateKey;
  other = (await generateKeyPair('RS256')).privateKey;
  jwks = { keys: [{ ...(await exportJWK(kp.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }] };
});

beforeEach(async () => {
  // Serve the test JWKS in place of Cloudflare's certs endpoint.
  const real = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
    String(input instanceof Request ? input.url : input) === CERTS
      ? Promise.resolve(Response.json(jwks))
      : real(input, init),
  );
  await env.DB.batch([
    env.DB.prepare('DELETE FROM editors'),
    env.DB.prepare(`INSERT INTO editors (email, role) VALUES
      ('dev@example.com', 'admin'), ('Red@Example.com', 'editor')`),
  ]);
});
afterEach(() => vi.restoreAllMocks());

type Claims = { email?: string; iss?: string; aud?: string; exp?: number; key?: CryptoKey };
async function token(c: Claims = {}) {
  const jwt = new SignJWT(c.email === undefined ? {} : { email: c.email })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(c.iss ?? `https://${TEAM}`)
    .setAudience(c.aud ?? AUD)
    .setIssuedAt()
    .setExpirationTime(c.exp ?? '5m');
  return jwt.sign(c.key ?? good);
}

const me = (jwt?: string, host = 'https://example.com', extra?: Record<string, string>) =>
  app.request(
    `${host}/api/admin/me`,
    { headers: jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {} },
    testEnv(extra),
  );

describe('Access middleware', () => {
  it('accepts a valid token for an editor (email case-insensitive)', async () => {
    const res = await me(await token({ email: 'red@example.COM' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ email: 'Red@Example.com', role: 'editor' });
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('returns 403 for a valid token whose email is not an editor', async () => {
    const res = await me(await token({ email: 'stranger@example.com' }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: 'forbidden' });
  });

  it.each([
    ['no header', async () => undefined],
    ['garbage', async () => 'not.a.jwt'],
    ['wrong audience', () => token({ email: 'dev@example.com', aud: 'other' })],
    ['wrong issuer', () => token({ email: 'dev@example.com', iss: 'https://evil.example.com' })],
    ['expired', () => token({ email: 'dev@example.com', exp: Math.floor(Date.now() / 1000) - 60 })],
    ['other signing key', () => token({ email: 'dev@example.com', key: other })],
    ['no email claim (service token)', () => token({})],
  ])('returns 401 for %s', async (_, make) => {
    const res = await me(await make());
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'unauthorized' });
  });

  it('returns 401 while ACCESS_* are still placeholders', async () => {
    const res = await me(await token({ email: 'dev@example.com' }), undefined, {
      ACCESS_TEAM_DOMAIN: 'REPLACE_ME.cloudflareaccess.com',
    });
    expect(res.status).toBe(401);
  });

  it('normalizes the team domain', () => {
    expect(normalizeTeamDomain(' https://a.cloudflareaccess.com/ ')).toBe('a.cloudflareaccess.com');
  });
});

describe('Dev bypass', () => {
  const dev = { DEV_EDITOR_EMAIL: 'dev@example.com' };

  it('works on localhost when ENVIRONMENT=dev', async () => {
    const res = await me(undefined, 'http://localhost:5173', dev);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ email: 'dev@example.com', role: 'admin' });
  });

  it('is off outside ENVIRONMENT=dev', async () => {
    const res = await me(undefined, 'http://localhost:5173', { ...dev, ENVIRONMENT: 'production' });
    expect(res.status).toBe(401);
  });

  it('is off on a non-local host', async () => {
    expect((await me(undefined, 'https://kortnyhet.no', dev)).status).toBe(401);
  });

  it('still needs an editors row', async () => {
    const res = await me(undefined, 'http://localhost', { DEV_EDITOR_EMAIL: 'nobody@example.com' });
    expect(res.status).toBe(403);
  });
});

describe('requireAdmin', () => {
  const guarded = new Hono<AdminEnv>()
    .use('*', access())
    .get('/x', requireAdmin(), (c) => c.text('ok'));
  const call = async (email: string) =>
    guarded.request('https://example.com/x', {
      headers: { 'Cf-Access-Jwt-Assertion': await token({ email }) },
    }, testEnv());

  it('lets admins through', async () => expect((await call('dev@example.com')).status).toBe(200));
  it('blocks editors with 403', async () => expect((await call('red@example.com')).status).toBe(403));
});
