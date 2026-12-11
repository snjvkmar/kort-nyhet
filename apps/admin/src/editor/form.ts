import { CardCreate } from '@kort-nyhet/shared/admin-schema';
import { HEADLINE_MAX, type Card } from '@kort-nyhet/shared/schema';

/** Editor form state: every field as the string the input holds. */
export type FormValues = {
  category_id: string;
  headline: string;
  summary: string;
  source_name: string;
  source_url: string;
  teaser: string;
  author: string;
  image_key: string;
  image_alt: string;
};
export type FieldName = keyof FormValues;
/** Error kinds, mapped to nb-NO text in strings.admin.editor.err. */
export type FieldError = 'required' | 'tooLong' | 'tooManyWords' | 'https' | 'altRequired';
export type FieldErrors = Partial<Record<FieldName, FieldError>>;

/** Character limits with a counter. The summary counts words instead (SUMMARY_WORDS). */
export const LIMITS = { headline: HEADLINE_MAX, source_name: 80, teaser: 120, author: 80, image_alt: 200 } as const;

export function emptyForm(categoryId?: number): FormValues {
  return {
    category_id: categoryId ? String(categoryId) : '',
    headline: '',
    summary: '',
    source_name: '',
    source_url: '',
    teaser: '',
    author: '',
    image_key: '',
    image_alt: '',
  };
}

export function fromCard(c: Card): FormValues {
  return {
    category_id: String(c.category_id),
    headline: c.headline,
    summary: c.summary,
    source_name: c.source_name,
    source_url: c.source_url,
    teaser: c.teaser ?? '',
    author: c.author ?? '',
    image_key: c.image_key ?? '',
    image_alt: c.image_alt ?? '',
  };
}

const orNull = (s: string) => (s.trim() === '' ? null : s.trim());

/** The request body the API expects (before zod), with empty optional fields as null. */
export function toPayload(v: FormValues) {
  return {
    category_id: Number(v.category_id) || 0,
    headline: v.headline.trim(),
    summary: v.summary.trim(),
    source_name: v.source_name.trim(),
    source_url: v.source_url.trim(),
    teaser: orNull(v.teaser),
    author: orNull(v.author),
    image_key: orNull(v.image_key),
    image_alt: orNull(v.image_key) ? orNull(v.image_alt) : null,
  };
}

/** Validate with the shared zod schema; an image also needs alt text. */
export function validate(v: FormValues): { ok: true; data: CardCreate } | { ok: false; errors: FieldErrors } {
  const payload = toPayload(v);
  const res = CardCreate.safeParse(payload);
  const errors: FieldErrors = {};
  if (!res.success) {
    for (const issue of res.error.issues) {
      const field = issue.path[0] as FieldName;
      if (errors[field]) continue;
      if (issue.code === 'too_big') errors[field] = 'tooLong';
      else if (issue.code === 'custom' && issue.message === 'tooManyWords') errors[field] = 'tooManyWords';
      else if (field === 'source_url' && payload.source_url !== '') errors[field] = 'https';
      else errors[field] = 'required';
    }
  }
  if (payload.image_key && !payload.image_alt && !errors.image_alt) errors.image_alt = 'altRequired';
  if (res.success && Object.keys(errors).length === 0) return { ok: true, data: res.data };
  return { ok: false, errors };
}

export function sameValues(a: FormValues, b: FormValues) {
  return (Object.keys(a) as FieldName[]).every((k) => a[k] === b[k]);
}

/** A Card-shaped object for the live preview. */
export function previewCard(v: FormValues, publishedAt: string | null, base?: Card): Card {
  const p = toPayload(v);
  const now = new Date().toISOString();
  return {
    id: base?.id ?? '00000000000000000000000000',
    status: base?.status ?? 'draft',
    created_by: base?.created_by ?? '',
    created_at: base?.created_at ?? now,
    updated_at: now,
    ...p,
    category_id: p.category_id || 1,
    published_at: publishedAt ?? now,
  };
}
