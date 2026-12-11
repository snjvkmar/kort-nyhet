import { z } from 'zod';

/** ISO 8601 UTC, normalised to second precision ("2026-12-09T10:00:00Z") to match D1 defaults. */
export const isoUtc = z.iso
  .datetime({ offset: false })
  .transform((s) => new Date(s).toISOString().slice(0, 19) + 'Z');

export const CardStatus = z.enum(['draft', 'published', 'archived']);

export const Category = z.object({
  id: z.number().int(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(40),
  sort_order: z.number().int(),
  is_active: z.boolean(),
});

/** Card text limits that fit one phone screen: headline on two lines, summary 25-50 words. */
export const HEADLINE_MAX = 70;
export const SUMMARY_WORDS = { min: 25, max: 50 } as const;
export const countWords = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();

/** Card fields an editor writes (status and timing go through publish/unpublish). */
export const CardFields = z.object({
  category_id: z.number().int().positive(),
  headline: z.string().trim().min(1).max(HEADLINE_MAX),
  // Max words is enforced; the minimum is a warning in the editor (short breaking news is fine).
  summary: z
    .string()
    .trim()
    .min(1)
    .max(400)
    .refine((s) => countWords(s) <= SUMMARY_WORDS.max, { message: 'tooManyWords' }),
  image_key: optionalText(200),
  image_alt: optionalText(200),
  source_name: z.string().trim().min(1).max(80),
  source_url: z.url({ protocol: /^https$/ }),
  teaser: optionalText(120),
  author: optionalText(80),
});

/** A full card as an editor or seed would describe it. */
export const CardInput = CardFields.extend({
  status: CardStatus.default('draft'),
  published_at: isoUtc.nullable().optional(),
});

/** A card as stored and returned by the API. */
export const Card = z.object({
  id: z.string().length(26),
  category_id: z.number().int(),
  headline: z.string(),
  summary: z.string(),
  image_key: z.string().nullable(),
  image_alt: z.string().nullable(),
  source_name: z.string(),
  source_url: z.string(),
  teaser: z.string().nullable(),
  author: z.string().nullable(),
  status: CardStatus,
  published_at: z.string().nullable(),
  created_by: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const FEED_DEFAULT_LIMIT = 20;
export const FEED_MAX_LIMIT = 50;

export const FeedQuery = z.object({
  category: z.string().regex(/^[a-z0-9-]+$/).optional(),
  cursor: z.string().regex(/^[^|]+\|[0-9A-HJKMNP-TV-Z]{26}$/).optional(),
  limit: z.coerce.number().int().min(1).max(FEED_MAX_LIMIT).default(FEED_DEFAULT_LIMIT),
});

export const FeedResponse = z.object({
  items: z.array(Card),
  nextCursor: z.string().nullable(),
});

export type CardStatus = z.infer<typeof CardStatus>;
export type Category = z.infer<typeof Category>;
export type CardFields = z.infer<typeof CardFields>;
export type CardInput = z.infer<typeof CardInput>;
export type Card = z.infer<typeof Card>;
export type FeedQuery = z.infer<typeof FeedQuery>;
export type FeedResponse = z.infer<typeof FeedResponse>;
