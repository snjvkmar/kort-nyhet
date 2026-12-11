# Kort Nyhet
Mobile-first PWA of short news cards, Norwegian (nb-NO) UI. One card per screen, swipe up for next, category slider on top, bottom bar opens the publisher's article. Admin panel where editors create and publish cards. No domain yet: production runs on workers.dev (reader kort-nyhet.<sub>.workers.dev, admin kort-nyhet-admin.<sub>.workers.dev). Later target: kortnyhet.no (www redirects) and admin.kortnyhet.no.

## Stack
- npm workspace with two Cloudflare Workers with static assets, each built with Vite + @cloudflare/vite-plugin (1.x). Not Cloudflare Pages.
  - apps/reader = Worker kort-nyhet: reader PWA, public API, /img. No auth.
  - apps/admin = Worker kort-nyhet-admin: admin SPA at / (routes /, /kort/ny, /kort/:id, /kategorier, /redaktorer, /aktivitet), /api/admin/*, /img for the preview. Whole workers.dev address behind Cloudflare Access.
  - Both share D1 and R2 (same bindings, same database_id). Each wrangler.jsonc: top level = dev/tests, env.production = deploy (built with CLOUDFLARE_ENV=production).
- UI: Preact + TypeScript, plain CSS with CSS variables, router preact-iso. No UI framework.
- API: Hono in apps/*/worker. Validation: zod schemas in packages/shared, used by both Workers and the admin UI.
- Data: D1 (binding DB). Images in R2 (binding IMAGES), served at /img/:key by both Workers.
- Admin auth: Cloudflare Access JWT (header Cf-Access-Jwt-Assertion) verified with jose against ACCESS_TEAM_DOMAIN and ACCESS_AUD; email must exist in editors. Admin Worker only. Dev bypass: DEV_EDITOR_EMAIL in apps/admin/.dev.vars, only when ENVIRONMENT=dev on localhost. No own login pages, no email sending.
- Tests: vitest with @cloudflare/vitest-plugin (renamed from @cloudflare/vitest-pool-workers), one suite per app in apps/*/test.
- Local dev: npm run dev starts reader :5173 then admin :5174, sharing .wrangler/state (D1/R2). Deploy: DEPLOY.md; CI in .github/workflows/ci.yml.

## Layout
apps/reader: src (PWA), worker (Hono public API), test, wrangler.jsonc, vite/pwa config
apps/admin: src (SPA), worker (Hono admin API, Access middleware, admin-db), test, wrangler.jsonc
packages/shared (@kort-nyhet/shared, source only, imported by subpath): schema, admin-schema, strings, theme.css, db (feed queries), http (json, jsonError, serveImage), card/* (NewsCard, Icons, api, saved, share, store, time, toast, card.css)
migrations (D1, root, shared) | seed (dev data) | scripts (dev.mjs, bundle-report.mjs)

## Data
categories(id, slug, name, sort_order, is_active)
cards(id ULID, category_id, headline <=70, summary <=50 words (25-50 advised, max 400 chars), image_key, image_alt, source_name, source_url https only, teaser, author, status draft|published|archived, published_at ISO UTC (future = scheduled), created_by, created_at, updated_at)
editors(email, role editor|admin) | audit_log(id, at, email, action, card_id)
Readers see status='published' AND published_at <= now. Feed: newest first, cursor = published_at|id, limit 20.

## API
Reader Worker, public: GET /api/health, /api/categories, /api/feed?category=&cursor=&limit=, /api/cards/:id, /img/:key. Feed and categories cached 30 s with the Cache API.
Admin Worker (/api/admin/*, Access JWT required; also GET /api/health and /img/:key): me; cards list/create/update/delete; cards/:id/publish and /unpublish; uploads; categories and editors (admin role only). Every write adds an audit_log row.

## Design (Nordic)
CSS variables in packages/shared/src/theme.css, light / dark:
--bg #F7F5F0 / #12171D, --surface #FFFFFF / #1B222A, --text #1C2430 / #ECEFF2, --muted #5B6573 / #9AA5B1, --line #E3DED4 / #2A333D, --accent #2F5D7C / #7FB0CF, --alert #B23A48 / #E07A86.
Font Inter (self-hosted variable, latin subset), system fallback. Headline 22/28 weight 650, summary 17/26, meta 13 muted. Long cards on short screens step down (card/fit.ts) to at least 19/24 and 15/22 with a 2:1 picture. Radius 12 px, 1 px --line borders, no shadows or gradients, 20 px side padding. Active chip: --text with 2 px --accent underline. Wordmark "kort nyhet" lowercase Inter 700 with a small --accent square. Icon: --accent rounded square with white lowercase k.

## Conventions
- All UI text in packages/shared/src/strings.ts (nb-NO).
- Files under ~200 lines. No new dependency without stating why.
- Check current Cloudflare docs for config syntax instead of relying on memory.
- After each task: run npm run typecheck and npm test, append 3-5 lines to PROGRESS.md, reply with at most 10 lines. Never paste whole files in replies.
