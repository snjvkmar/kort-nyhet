import { z } from 'zod';
import { Card, CardFields, Category, FEED_DEFAULT_LIMIT, FEED_MAX_LIMIT, isoUtc } from './schema';

export const ULID_RE = /^[0-9A-HJKMNP-TV-Z]{26}$/;

/** POST /api/admin/cards: always created as a draft. */
export const CardCreate = CardFields;
/** PUT /api/admin/cards/:id: any subset of the editable fields. */
export const CardUpdate = CardFields.partial();
/** POST /api/admin/cards/:id/publish: omit published_at for now; a future time schedules. */
export const PublishInput = z.object({ published_at: isoUtc.optional() });

/** "scheduled" = published with a future published_at; "published" = live now. */
export const AdminCardFilter = z.enum(['draft', 'scheduled', 'published', 'archived']);

export const AdminCardQuery = z.object({
  status: AdminCardFilter.optional(),
  category: z.string().regex(/^[a-z0-9-]+$/).optional(),
  q: z.string().trim().min(1).max(100).optional(),
  cursor: z.string().regex(ULID_RE).optional(),
  limit: z.coerce.number().int().min(1).max(FEED_MAX_LIMIT).default(FEED_DEFAULT_LIMIT),
});

export const AdminCardList = z.object({ items: z.array(Card), nextCursor: z.string().nullable() });

export const CategoryInput = Category.omit({ id: true, sort_order: true }).extend({
  sort_order: z.number().int().optional(),
  is_active: z.boolean().default(true),
});
export const CategoryUpdate = Category.omit({ id: true }).partial();
export const CategoryReorder = z.object({ ids: z.array(z.number().int().positive()).min(1).max(200) });

export const Role = z.enum(['editor', 'admin']);
export const EditorInput = z.object({ email: z.string().trim().toLowerCase().max(200).pipe(z.email()), role: Role.default('editor') });
export const EditorUpdate = z.object({ role: Role });

export const AuditEntry = z.object({
  id: z.number().int(),
  at: z.string(),
  email: z.string(),
  action: z.string(),
  card_id: z.string().nullable(),
  headline: z.string().nullable(),
});

export const UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
export const UPLOAD_TYPES = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' } as const;
export type UploadType = keyof typeof UPLOAD_TYPES;

export type CardCreate = z.infer<typeof CardCreate>;
export type CardUpdate = z.infer<typeof CardUpdate>;
export type AdminCardFilter = z.infer<typeof AdminCardFilter>;
export type AdminCardQuery = z.infer<typeof AdminCardQuery>;
export type AdminCardList = z.infer<typeof AdminCardList>;
export type CategoryInput = z.infer<typeof CategoryInput>;
export type CategoryUpdate = z.infer<typeof CategoryUpdate>;
export type EditorInput = z.infer<typeof EditorInput>;
export type AuditEntry = z.infer<typeof AuditEntry>;
