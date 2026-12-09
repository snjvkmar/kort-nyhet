## 1. Scaffold (2026-12-09)
- Vite 8 + Preact 11 + Hono 5 Worker; wrangler.jsonc with DB, IMAGES, ENVIRONMENT=dev, run_worker_first for /api/*, /img/*, /admin*. D1 database_id is a placeholder until prompt 13.
- Pinned @cloudflare/vite-plugin to 1.x: 2.0 (released 2026-12-08) no longer reads wrangler.jsonc and needs cloudflare.config.ts.
- Tests use @cloudflare/vitest-plugin (the renamed, non-deprecated @cloudflare/vitest-pool-workers) with Vitest 5.
- /admin navigations serve admin/index.html via env.ASSETS; checked in vite dev and preview. npm run typecheck runs wrangler types first.

## 2. Database and shared schema (2026-12-09)
- migrations/0001_init.sql: four tables plus feed indexes; CHECKs for headline/summary length, https source_url and status. Timestamps are ISO UTC at second precision.
- seed/dev.sql: 6 categories, 20 published Norwegian dev cards (published_at relative to now, last 3 days), dev@example.com as admin. Re-runnable.
- src/shared/schema.ts (zod 4, added as planned for shared validation) and src/worker/db.ts: listCategories, getFeed (keyset cursor published_at|id, limit 20, max 50), getCard. Readers never see drafts, archived, future or inactive-category cards.
- Tests apply migrations via readD1Migrations/applyD1Migrations in a setup file; 9 tests pass.

## 3. Public API (2026-12-09)
- src/worker/routes/public.ts: /api/categories ({items}), /api/feed (zod FeedQuery, {items, nextCursor}), /api/cards/:id (404 unless visible), /img/:key (R2 stream, keys may contain slashes, immutable 1-year cache).
- Categories and feed cached 30 s in caches.default keyed by full URL; only 200s are cached. Bad query returns 400 {error:"invalid_query"}; unknown /api and /img paths and errors return JSON {error}.
- FeedResponse field renamed cards -> items to match the plan. test/public-api.test.ts adds 17 tests; 26 pass in total.

## 4. Reader feed (2026-12-09)
- src/reader: preact-iso routes / and /k/:slug (plus /lagret and /mer placeholders for prompt 5); CategorySlider, Feed (scroll-snap y mandatory), NewsCard, BottomBar, TabBar; useFeed pages /api/feed when 5 cards remain and preloads the next 3 images; arrow keys move one card.
- Cards fill the space between header and tab bar (100dvh flex layout) rather than calc(100dvh - tab bar), so the sticky slider never covers a card.
- src/shared/theme.css holds the tokens, dark via prefers-color-scheme; Inter latin variable woff2 self-hosted from @fontsource-variable/inter (added: npm package for the font file, no runtime code).
- Cards without image get a category-colour block. Save/share buttons render but are wired in prompt 5. test/time.test.ts adds 2 tests; 28 pass.
