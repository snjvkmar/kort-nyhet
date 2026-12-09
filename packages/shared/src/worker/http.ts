import type { Context } from 'hono';

/** JSON response with the charset set, used by both Workers. */
export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra },
  });

export const jsonError = (error: string, status: number) => json({ error }, status);

type ImgEnv = { Bindings: { IMAGES: R2Bucket } };

/**
 * GET /img/:key{.+} from R2. Keys may contain slashes ("2026/12/abc.webp").
 * Mounted on the reader (readers) and the admin (editor preview), same bucket.
 */
export async function serveImage(c: Context<ImgEnv>): Promise<Response> {
  const key = c.req.param('key') ?? '';
  if (!key || key.includes('..')) return jsonError('not_found', 404);
  const obj = await c.env.IMAGES.get(key);
  if (!obj) return jsonError('not_found', 404);

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/octet-stream');
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', obj.httpEtag);
  return new Response(obj.body, { headers });
}
