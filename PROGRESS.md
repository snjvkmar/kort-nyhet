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

## 5. Reader extras (2026-12-09)
- /c/:id fetches the shared card first, then continues with For deg (deduped); a missing card shows a toast. Share uses navigator.share with the /c/:id URL, else copies it and shows a toast.
- Bookmark saves full card snapshots in localStorage (kn.saved.v1, newest first, max 200); /lagret shows them as the same snap cards. Pure helpers live in src/reader/store.ts so the Worker test suite can cover them.
- /mer: theme (system/light/dark via data-theme on html), text size (normal/large via data-text), about, iPhone install steps. Prefs in kn.prefs.v1, applied before first render.
- End card "Du er à jour", empty/error states with retry (auto-retry when back online), offline banner via navigator.onLine; reduced motion turns JS smooth scrolling off too. 4 new tests, 32 pass; checked in Chromium (iPhone 13) with screenshots in project files screenshots/prompt-5.

## 6. PWA (2026-12-09)
- vite-plugin-pwa 2 (generateSW) with options in pwa.config.ts; workbox-window added as its peer for the update prompt. Manifest per plan; icons generated from public/icon.svg with @vite-pwa/assets-generator (npm run icons, PNGs committed).
- Precache reader shell only (admin entry and admin-* chunks ignored); index.html is precached as / because Workers assets redirect /index.html. Feed/categories NetworkFirst 3 s, /img CacheFirst; fallback denylist /admin, /api/, /img/. A small Vite plugin strips the manifest link from admin HTML.
- src/reader/pwa.tsx: registerType prompt with "Ny versjon / Oppdater" toast, beforeinstallprompt captured and an install chip after the 5th distinct card (dismiss remembered). iOS meta tags and apple-touch-icon in index.html.
- Checked on a production build (vite preview, Chromium): /admin registers no SW and has no manifest, offline reload shows the cached feed, update toast reloads into the new build. 32 tests pass; screenshots in screenshots/prompt-6. Seed has no images, so /img caching was not exercised.

## 7. Admin auth (2026-12-09)
- src/worker/middleware/access.ts: verifies Cf-Access-Jwt-Assertion with jose (added as planned; remote JWKS from https://{team}/cdn-cgi/access/certs, cached per isolate), issuer, AUD and RS256; email claim lowercased and matched case-insensitively in editors. 401 {error:"unauthorized"}, 403 {error:"forbidden"}; requireAdmin() for admin-only routes. Admin responses are Cache-Control private, no-store.
- Dev bypass needs ENVIRONMENT=dev, DEV_EDITOR_EMAIL and a localhost host. DEV_EDITOR_EMAIL lives only in .dev.vars (see .dev.vars.example), never wrangler.jsonc, so a deploy cannot carry it.
- src/worker/routes/admin.ts mounted at /api/admin with GET /me. ACCESS_TEAM_DOMAIN and ACCESS_AUD are REPLACE_ME placeholders in wrangler.jsonc; while unset every token is rejected (401).
- test/admin-access.test.ts signs tokens with a local RSA key and serves its JWKS through a fetch spy; 17 new tests, 49 pass. Checked /api/admin/me in vite dev with the bypass.

## 8. Admin API (2026-12-09)
- Routes split under src/worker/routes: admin-cards (list with status draft|scheduled|published|archived, category, q, ULID cursor; get, create as draft, partial PUT, delete, publish with optional published_at, unpublish), admin-uploads, admin-manage (categories CRUD + reorder, editors CRUD, GET /audit last 200, ?card_id= filter). Request/response schemas in src/shared/admin-schema.ts; CardFields split out of CardInput.
- Editors delete drafts only, admins any card. GET /categories is open to editors (card form needs it); other category, editor and audit routes need requireAdmin. Admins cannot demote or remove themselves. Category with cards cannot be deleted (409, deactivate instead).
- Every write runs its audit_log row in the same D1 batch. Uploads: field "file", <= 2 MB, webp/jpeg/png checked by magic bytes, key yyyy/mm/{ulid}.ext, no new dependency (small ULID helper in src/worker/ulid.ts).
- Publish/unpublish reach readers within the 30 s feed cache. Bad bodies return 400 {error:"invalid_body", issues:[{path,message}]}. 29 new tests (dev bypass on localhost), 78 pass.

## 9. Admin shell and card list (2026-12-09)
- src/admin: preact-iso router scoped to /admin; shell loads /me and /categories once (SessionContext). Sidebar Kort, Kategorier, Redaktører, Aktivitet (last three admin only; placeholders until prompt 11), header with email, role and "Logg ut" to /cdn-cgi/access/logout. Below 900 px the sidebar becomes a top strip.
- /admin/kort: table (headline, category, status badge incl. scheduled, published_at in Oslo time, author), status/category selects and 300 ms debounced search kept in the URL query, cursor "Last flere", row actions edit (links to /admin/kort/:id, built in prompt 10), publish/unpublish, delete via a native <dialog> confirm. Editors only see delete on drafts.
- api.ts fetch wrapper maps {error} codes to nb-NO toasts (toast.tsx, stacked, errors stay 6 s). Unpublish keeps published_at (prompt 8 API), so drafts show "–" in the list.
- test/admin-status.test.ts adds 3 tests (81 pass). Checked in Chromium on vite dev with the dev bypass; screenshots in project files screenshots/prompt-9.

## 10. Card editor (2026-12-09)
- /admin/kort/ny and /admin/kort/:id (CardEditorPage): category, headline /100, summary /400, image + alt text (required when there is an image), source, https URL, bottom-bar teaser, author. Validated with the shared CardCreate zod schema before sending; errors per field in nb-NO, first invalid field focused.
- Image: file → 16:9 crop on a canvas with a position slider → max 1200 px wide → WebP 0.82 (JPEG 0.82 fallback where the browser cannot encode WebP) → POST /api/admin/uploads (api() now takes a FormData).
- Buttons: Lagre utkast/endringer, Publiser nå, Planlegg (datetime-local in Europe/Oslo, stored UTC; editor/oslo.ts handles DST). New cards redirect to their /:id after the first save. Unsaved changes: beforeunload prompt plus a confirm on in-app links (browser back is not guarded).
- Live preview renders the reader NewsCard in a 375×720 frame, made inert so save/share do nothing. 8 new tests (89 pass); checked in Chromium on vite dev, screenshots in project files screenshots/prompt-10.

## 11. Categories, editors, activity (2026-12-09)
- /admin/kategorier: inline name and slug per row (Lagre when changed), active switch (optimistic, reverts on error), up/down reorder via POST /categories/reorder, add form with slug made from the name (æøå → ae/o/a). Changes update the shell's session category list, so the card form sees them at once; readers see them within the 30 s cache.
- /admin/redaktorer: add email + role (validated with the shared EditorInput schema), role select per row, Fjern with the <dialog> confirm. Your own row is marked "deg" and locked, matching the API's cannot_change_self.
- /admin/aktivitet: last 200 audit rows, Oslo time, email, nb-NO action text (src/admin/manage.ts, pure) and a link to the card. GET /api/admin/audit now LEFT JOINs cards for the current headline (null once deleted → "slettet kort").
- All three pages are wrapped in AdminOnly (API enforces 403 too). strings.ts is now ~235 lines, kept as one file as CLAUDE.md asks. 5 new tests (94 pass); checked in Chromium on vite dev, screenshots in project files screenshots/prompt-11.

## 12. Quality pass (2026-12-09)
- Build is warning-free (vite.config imports pwa.config.ts with its extension). Reader JS is ~20 KB gzipped (reader 4.7 + shared NewsCard/preact chunk 12.9 + workbox-window 2.2); biggest modules: preact, strings.ts, preact-iso router. Admin is 33 KB, mostly zod. `npm run size` (scripts/bundle-report.mjs) lists the largest modules per chunk.
- WCAG AA: fixed white text on --alert/--accent in dark (offline banner, error toast, saved bookmark now use --surface), opacity-dimmed archived badge and inactive category rows, and form field borders (--muted, 3:1). All token pairs used for text pass 4.5:1 in both themes.
- Feed and Lagret are ARIA feeds: each card an article with posinset/setsize and an h2, h1 wordmark, Arrow/Page keys move focus and scroll one card (components/cardKeys.ts), visible focus ring, bottom bar says it opens a new tab, meta separators read as commas. Strings audit found no inline UI text; admin title now matches strings.adminTitle.
- Known gaps closed: editor now asks before browser back (guard history entry in useUnsavedGuard); /img caching checked with uploaded images (immutable 1-year header, SW CacheFirst, images show offline). README.md with setup, dev and deploy steps. 94 tests pass; screenshots in project files screenshots/prompt-12.

## 13. Two Workers and deploy prep (2026-12-09)
- npm workspace (git mv kept history): apps/reader (Worker kort-nyhet: PWA, public API, /img), apps/admin (Worker kort-nyhet-admin: SPA at /, routes /, /kort/ny, /kort/:id, /kategorier, /redaktorer, /aktivitet, plus /api/admin/* and /img for the preview), packages/shared (@kort-nyhet/shared: schemas, strings, theme, db, http helpers, NewsCard and its helpers). Package versions unchanged; the lock only gained the workspace links.
- Each wrangler.jsonc: workers_dev true, preview_urls false, SPA assets, run_worker_first /api/* and /img/*, same DB/IMAGES bindings, migrations at the root; env.production (ENVIRONMENT=production; Access vars on the admin only) is picked with CLOUDFLARE_ENV=production at build. Reader PWA lost its /admin exclusions; admin logout link uses target="_top" so the router lets it through.
- npm run dev starts reader :5173, then admin :5174 once the reader answers (starting both at once hit "database is locked" on the shared .wrangler/state). Checked in Chromium: admin list, editor preview and a card created in the admin showing in the reader API.
- Admin tests check reader visibility through the shared getFeed/getCard instead of the reader's HTTP entry. 94 tests pass (reader 32, admin 62). DEPLOY.md and .github/workflows/ci.yml added (deploy job skips until Cloudflare secrets exist); nothing was created on Cloudflare.

## Demo content (2026-12-09)
- seed/demo: 24 Norwegian demo cards (4 per category) in cards.json, sharing 3 own flat illustrations (fjord, nordlys, diagram; 90 KB total) drawn by make_images.py (Pillow, only needed to redraw).
- scripts/demo.mjs via npm run demo:add / demo:remove (live, --remote --env production) and :local variants. Uploads images to R2 demo/*, inserts categories with INSERT OR IGNORE, cards marked created_by='demo', re-runnable. Remove deletes only demo cards and images, keeps categories. No editor rows.
- Checked locally: add, re-add (still 24), reader shows images, remove empties the feed and /img/demo/* 404s. DEPLOY.md has a short section. No TS changes; typecheck and 94 tests pass.

## Mobile layout tweaks (2026-12-11)
- Card picture runs edge to edge (no side margin or rounded corners); text keeps 20 px padding.
- «Les hele saken» bar is a full-width strip above the tab bar with a light --accent tint and top line, so it does not read as navigation.
- Limits in shared schema: headline max 70 characters, summary max 50 words (still max 400 chars, as in the DB check). Admin shows a live word counter; under 25 words is a warning, not an error. DB unchanged, no migration.
- Typecheck and 97 tests pass (reader 33, admin 64). Checked in Chromium at 375x667 light/dark and the admin editor.
- Demo data updated for the new limits: every summary is now 25-30 words (tested: 30 words with a two-line headline is the most that fits at 375x667 without cutting the time/source line), headlines stay <=70 characters. New test apps/reader/test/demo.test.ts checks the demo cards against the shared limits.
- Demo images redrawn at 1440x810 for sharp edge-to-edge display; the diagram and night-sky backgrounds no longer match --bg, and the bottom-right corner is left clear for the save/share buttons.

## Text fits small phones (2026-12-11)
- card/fit.ts (useFitText in NewsCard) steps a card down only when its text would be cut: 1) headline 20/26 + summary 16/24, 2) also picture 2:1, 3) 19/24 + 15/22. Short cards and tall phones keep full size; re-fits on resize, font load and Mer > Tekststørrelse. Large text steps down less (never below 22/28 + 17/26).
- Measured with 30-50 word test cards: 50 words now fit at 375x667 and 393x659; 45 at 360x640. With large text, 40+ words can still be cut on short phones (accepted trade-off). Admin preview uses the same component.

## RSS test content (2026-12-18)
- scripts/rss.mjs (npm run rss:check / rss:add / rss:remove, :local variants) fetches the feeds in scripts/rss-feeds.json (NRK per category + regjeringen.no), up to 8 cards per feed, headline cut to 70 chars, summary to 50 words/400 chars, dates never in the future.
- Cards marked created_by='rss', ids from a hash of the link, re-run replaces them. No feed pictures: the 3 demo illustrations are uploaded under rss/ in R2. Adds missing standard categories like demo:add.
- Parsing lives in scripts/rss-parse.mjs (no deps, RSS + Atom), tested in apps/reader/test/rss.test.ts. demo.mjs now shares scripts/wrangler.mjs.
- Checked locally with a fake feed: add, re-add (still 8), demo cards untouched, remove. Typecheck and 127 tests pass (reader 63, admin 64). Real NRK feeds checked 2026-12-18: 5 work (no økonomi feed, removed), about half the items have 1-7 word summaries and are skipped (min 8 words), giving ~38 cards. regjeringen.no answers bots with a Cloudflare challenge from the cloud; the script just skips it if that happens on the Mac too.

## Stock photos for RSS cards (2026-12-20)
- With PEXELS_API_KEY (env var or gitignored rss.env) rss:add/rss:check give each card a Pexels photo; Pexels chosen over Unsplash because its license allows storing the file in our R2 with no required credit (we still credit the photographer in the alt text). Unsplash requires hotlinking plus attribution.
- scripts/stock-photo.mjs: search words from the headline (no names, no filler words, longest first, locale nb-NO), then the best word, then an English category term; no photo reused within an import. No key, no match, bad key or rate limit: demo illustrations as before.
- Photos stored as rss/pexels-<id>.jpg; re-import deletes photos no longer used, rss:remove deletes all of them (keys read from D1 via new wrangler.mjs query()).
- Checked locally with stubbed feed + Pexels (add, re-add, remove, no-key fallback); real Pexels API not reachable from the cloud session. Typecheck and tests pass.
