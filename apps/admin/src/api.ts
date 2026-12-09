import { strings } from '@kort-nyhet/shared/strings';
import { showToast } from './toast';

const t = strings.admin;

/** An API error; `code` is the {error} field from the Worker, or "network". */
export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export function errorMessage(code: string) {
  return t.errors[code] ?? t.errors.unknown;
}

/** `form` sends multipart (uploads) instead of a JSON body. */
type Opts = { method?: string; body?: unknown; form?: FormData; quiet?: boolean };

/**
 * Fetch an /api/admin path as JSON. Any failure shows a toast (unless quiet) and throws ApiError.
 * A 204 resolves to undefined.
 */
export async function api<T>(path: string, opts: Opts = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/admin${path}`, {
      method: opts.method ?? 'GET',
      credentials: 'same-origin',
      headers: opts.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: opts.form ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)),
    });
  } catch {
    return fail(0, 'network', opts.quiet);
  }
  if (res.status === 204) return undefined as T;
  const data = (await res.json().catch(() => null)) as { error?: string } | null;
  if (!res.ok) return fail(res.status, data?.error ?? 'unknown', opts.quiet);
  return data as T;
}

function fail(status: number, code: string, quiet?: boolean): never {
  if (!quiet) showToast(errorMessage(code), 'error');
  throw new ApiError(status, code);
}

/** Build a query string, leaving out empty values. */
export function qs(params: Record<string, string | number | undefined | null>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}
