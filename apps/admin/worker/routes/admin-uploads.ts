import { Hono } from 'hono';
import { UPLOAD_MAX_BYTES, UPLOAD_TYPES, type UploadType } from '@kort-nyhet/shared/admin-schema';
import { audit } from '../admin-db';
import type { AdminEnv } from '../middleware/access';
import { ulid } from '../ulid';
import { jsonError } from '@kort-nyhet/shared/http';

/** True when the first bytes match the declared type, so a renamed file is refused. */
export function sniffMatches(type: UploadType, b: Uint8Array): boolean {
  const at = (sig: number[], off = 0) => sig.every((v, i) => b[off + i] === v);
  if (type === 'image/png') return at([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (type === 'image/jpeg') return at([0xff, 0xd8, 0xff]);
  return at([0x52, 0x49, 0x46, 0x46]) && at([0x57, 0x45, 0x42, 0x50], 8); // RIFF....WEBP
}

/** POST /api/admin/uploads: multipart field "file", returns {image_key}. */
export const adminUploads = new Hono<AdminEnv>();

adminUploads.post('/', async (c) => {
  const len = Number(c.req.header('Content-Length') ?? 0);
  if (len > UPLOAD_MAX_BYTES + 64 * 1024) return jsonError('too_large', 413);

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return jsonError('invalid_body', 400);
  }
  const file = form.get('file');
  if (!(file instanceof File)) return jsonError('missing_file', 400);
  if (file.size > UPLOAD_MAX_BYTES) return jsonError('too_large', 413);
  const type = file.type as UploadType;
  if (!(type in UPLOAD_TYPES)) return jsonError('unsupported_type', 415);

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!sniffMatches(type, bytes)) return jsonError('unsupported_type', 415);

  const d = new Date();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const key = `${d.getUTCFullYear()}/${mm}/${ulid()}.${UPLOAD_TYPES[type]}`;
  await c.env.IMAGES.put(key, bytes, { httpMetadata: { contentType: type } });
  await audit(c.env.DB, c.get('editor').email, `upload:${key}`).run();
  return c.json({ image_key: key }, 201);
});
