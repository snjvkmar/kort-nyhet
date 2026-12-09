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
