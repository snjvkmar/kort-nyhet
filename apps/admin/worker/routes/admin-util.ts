import type { Context } from 'hono';
import type { z } from 'zod';
import type { AdminEnv } from '../middleware/access';

type Parsed<T> = { ok: true; data: T } | { ok: false; res: Response };

/** Parse a JSON body with a zod schema; 400 {error:"invalid_body", issues} on failure. */
export async function body<S extends z.ZodType>(c: Context<AdminEnv>, schema: S): Promise<Parsed<z.output<S>>> {
  let raw: unknown;
  try {
    const text = await c.req.text();
    raw = text ? JSON.parse(text) : {};
  } catch {
    return { ok: false, res: c.json({ error: 'invalid_json' }, 400) };
  }
  const r = schema.safeParse(raw);
  if (r.success) return { ok: true, data: r.data };
  const issues = r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  return { ok: false, res: c.json({ error: 'invalid_body', issues }, 400) };
}
