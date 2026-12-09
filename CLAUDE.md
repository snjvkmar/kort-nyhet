# Kort Nyhet
Mobile-first PWA of short news cards, Norwegian (nb-NO) UI. One card per screen, swipe up for next, category slider on top, bottom bar opens the publisher's article. Admin panel where editors create and publish cards. Production domain: kortnyhet.no (www redirects to it).

## Stack
- One Cloudflare Worker with static assets, built with Vite + @cloudflare/vite-plugin. Not Cloudflare Pages.
- UI: Preact + TypeScript, plain CSS with CSS variables, router preact-iso. No UI framework.
- API: Hono in src/worker. Validation: zod schemas in src/shared, shared by worker and admin.
- Data: D1 (binding DB). Images in R2 (binding IMAGES), served at /img/:key.
- Admin auth: Cloudflare Access JWT (header Cf-Access-Jwt-Assertion) verified with jose against ACCESS_TEAM_DOMAIN and ACCESS_AUD; email must exist in editors. Dev bypass: DEV_EDITOR_EMAIL, only when ENVIRONMENT=dev. No own login pages, no email sending.
- Tests: vitest with @cloudflare/vitest-plugin (renamed from @cloudflare/vitest-pool-workers).

## Layout
src/reader (PWA, index.html) | src/admin (SPA, admin/index.html) | src/worker (Hono) | src/shared (types, zod, strings.ts) | migrations (D1) | seed (dev data)

## Data
categories(id, slug, name, sort_order, is_active)
cards(id ULID, category_id, headline <=100, summary <=400, image_key, image_alt, source_name, source_url https only, teaser, author, status draft|published|archived, published_at ISO UTC (future = scheduled), created_by, created_at, updated_at)
editors(email, role editor|admin) | audit_log(id, at, email, action, card_id)
Readers see status='published' AND published_at <= now. Feed: newest first, cursor = published_at|id, limit 20.

## API
Public: GET /api/health, /api/categories, /api/feed?category=&cursor=&limit=, /api/cards/:id, /img/:key. Feed and categories cached 30 s with the Cache API.
Admin (/api/admin/*, Access JWT required): me; cards list/create/update/delete; cards/:id/publish and /unpublish; uploads; categories and editors (admin role only). Every write adds an audit_log row.

## Design (Nordic)
CSS variables in src/shared/theme.css, light / dark:
--bg #F7F5F0 / #12171D, --surface #FFFFFF / #1B222A, --text #1C2430 / #ECEFF2, --muted #5B6573 / #9AA5B1, --line #E3DED4 / #2A333D, --accent #2F5D7C / #7FB0CF, --alert #B23A48 / #E07A86.
Font Inter (self-hosted variable, latin subset), system fallback. Headline 22/28 weight 650, summary 17/26, meta 13 muted. Radius 12 px, 1 px --line borders, no shadows or gradients, 20 px side padding. Active chip: --text with 2 px --accent underline. Wordmark "kort nyhet" lowercase Inter 700 with a small --accent square. Icon: --accent rounded square with white lowercase k.

## Conventions
- All UI text in src/shared/strings.ts (nb-NO).
- Files under ~200 lines. No new dependency without stating why.
- Check current Cloudflare docs for config syntax instead of relying on memory.
- After each task: run npm run typecheck and npm test, append 3-5 lines to PROGRESS.md, reply with at most 10 lines. Never paste whole files in replies.
