# kort nyhet

Short news cards for mobile, in Norwegian (nb-NO). Readers swipe through one card per screen
and open the full story at the publisher. Editors write and publish cards in the admin app.

Two Cloudflare Workers in one npm workspace share a D1 database and an R2 bucket:
`apps/reader` (Worker `kort-nyhet`: reader PWA, public API, images at `/img/*`) and
`apps/admin` (Worker `kort-nyhet-admin`: admin SPA and `/api/admin/*`, behind Cloudflare Access).
Shared code lives in `packages/shared`. See `CLAUDE.md` for the full spec and
`PROGRESS.md` for what each build step added.

## Requirements

- Node.js 22 or newer and npm
- A Cloudflare account (only for deploy; local dev runs fully offline in Miniflare)

## Setup

```sh
npm install
cp apps/admin/.dev.vars.example apps/admin/.dev.vars   # dev login bypass for the admin on localhost
npm run db:migrate:local          # create the local D1 tables
npm run db:seed:local             # 6 categories, 20 demo cards, dev@example.com as admin
npm run demo:add:local            # optional: 24 demo cards with images (demo:remove:local undoes)
```

## Develop

```sh
npm run dev          # reader http://localhost:5173, admin http://localhost:5174 (same local D1/R2)
npm test             # Vitest in the Workers runtime, one suite per app
npm run typecheck    # wrangler types in each app, then tsc for workers, apps and configs
npm run build        # production bundles of both apps (dev config)
npm run size         # largest modules in each JS chunk, per app
npm run preview -w apps/reader   # reader build with the service worker on :4173
```

Both Workers keep local state in `.wrangler/state` at the root, so a card saved in the admin
shows in the reader. In dev, `/api/admin/*` skips Cloudflare Access when `ENVIRONMENT=dev`,
`DEV_EDITOR_EMAIL` is set in `apps/admin/.dev.vars` and the request comes from localhost. The
service worker only runs in preview and production. Changed a `wrangler.jsonc`? Run
`npm run typecheck` to regenerate that app's `worker-configuration.d.ts`, and don't commit the
`DEV_EDITOR_EMAIL` line it adds when `.dev.vars` exists.

## Deploy

See [DEPLOY.md](DEPLOY.md): first deploy to workers.dev, Cloudflare Access for the admin, the
GitHub Actions workflow, and adding a domain later.

## Layout

| Path | What |
| --- | --- |
| `apps/reader` | Reader Worker: PWA (`src`), public API (`worker`), tests, `wrangler.jsonc` |
| `apps/admin` | Admin Worker: SPA (`src`), admin API and Access middleware (`worker`), tests |
| `packages/shared` | Schemas, `strings.ts` (all UI text), `theme.css`, D1 feed queries, the news card |
| `migrations`, `seed` | D1 schema (used by both Workers) and dev data |
| `scripts` | `dev.mjs` (starts both Workers), `bundle-report.mjs` |
