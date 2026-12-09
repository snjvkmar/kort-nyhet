# kort nyhet

Short news cards for mobile, in Norwegian (nb-NO). Readers swipe through one card per screen
and open the full story at the publisher. Editors write and publish cards in `/admin`.

One Cloudflare Worker serves everything: the reader PWA, the admin SPA, the Hono API (`/api/*`)
and images from R2 (`/img/*`). Data lives in D1. See `CLAUDE.md` for the full spec and
`PROGRESS.md` for what each build step added.

## Requirements

- Node.js 22 or newer and npm
- A Cloudflare account (only for deploy; local dev runs fully offline in Miniflare)

## Setup

```sh
npm install
cp .dev.vars.example .dev.vars    # dev login bypass for /admin on localhost
npm run db:migrate:local          # create the local D1 tables
npm run db:seed:local             # 6 categories, 20 demo cards, dev@example.com as admin
```

## Develop

```sh
npm run dev          # http://localhost:5173 (reader) and http://localhost:5173/admin
npm test             # Vitest in the Workers runtime (D1 + R2 in memory)
npm run typecheck    # wrangler types, then tsc for worker, app and config
npm run preview      # production build served locally, with the service worker
npm run size         # production build, then the largest modules in each JS chunk
```

In dev, `/api/admin/*` skips Cloudflare Access when `ENVIRONMENT=dev`, `DEV_EDITOR_EMAIL` is set
in `.dev.vars` and the request comes from localhost. The service worker only runs in
`npm run preview` and production, not in `npm run dev`. Changed `wrangler.jsonc`? Run
`npm run typecheck` to regenerate `worker-configuration.d.ts`, and don't commit the
`DEV_EDITOR_EMAIL` line it adds when `.dev.vars` exists.

## Deploy

Check the current Cloudflare docs before running these; nothing here is automated.

1. `npx wrangler login`
2. Create the resources and put the D1 `database_id` into `wrangler.jsonc`:
   `npx wrangler d1 create kort-nyhet` and `npx wrangler r2 bucket create kort-nyhet-images`
3. In `wrangler.jsonc` set `ENVIRONMENT` to `production`, and `ACCESS_TEAM_DOMAIN` and
   `ACCESS_AUD` from a Cloudflare Access self-hosted application that covers
   `kortnyhet.no/admin*` and `kortnyhet.no/api/admin/*`.
4. `npm run db:migrate:remote` (do not run the dev seed against production)
5. Add the first admin:
   `npx wrangler d1 execute DB --remote --command "INSERT INTO editors (email, role) VALUES ('you@example.com', 'admin')"`
6. `npm run deploy` (builds, then `wrangler deploy`)
7. Attach the custom domain `kortnyhet.no` to the Worker and redirect `www.kortnyhet.no` to it.

## Layout

| Path | What |
| --- | --- |
| `src/reader` | Reader PWA (`index.html`) |
| `src/admin` | Admin SPA (`admin/index.html`) |
| `src/worker` | Hono API, Access middleware, D1 queries |
| `src/shared` | Types, zod schemas, `strings.ts` (all UI text), `theme.css` |
| `migrations`, `seed` | D1 schema and dev data |
| `test` | Vitest suites |
