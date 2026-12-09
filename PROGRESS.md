## 1. Scaffold (2026-12-09)
- Vite 8 + Preact 11 + Hono 5 Worker; wrangler.jsonc with DB, IMAGES, ENVIRONMENT=dev, run_worker_first for /api/*, /img/*, /admin*. D1 database_id is a placeholder until prompt 13.
- Pinned @cloudflare/vite-plugin to 1.x: 2.0 (released 2026-12-08) no longer reads wrangler.jsonc and needs cloudflare.config.ts.
- Tests use @cloudflare/vitest-plugin (the renamed, non-deprecated @cloudflare/vitest-pool-workers) with Vitest 5.
- /admin navigations serve admin/index.html via env.ASSETS; checked in vite dev and preview. npm run typecheck runs wrangler types first.
