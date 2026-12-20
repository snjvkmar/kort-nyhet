# Deploy kort nyhet to Cloudflare (workers.dev)

Two Workers on free workers.dev addresses, sharing one D1 database and one R2 bucket:

| Worker | Folder | Address | Who |
| --- | --- | --- | --- |
| `kort-nyhet` | `apps/reader` | `https://kort-nyhet.<subdomain>.workers.dev` | Everyone, no login |
| `kort-nyhet-admin` | `apps/admin` | `https://kort-nyhet-admin.<subdomain>.workers.dev` | Editors, behind Cloudflare Access |

`<subdomain>` is your account's workers.dev subdomain. Everything below fits the free plans.
Cloudflare's dashboard changes now and then: if a menu name differs, the linked docs have the
current one. Run all commands from the repository root after `npm install`.

## First deploy

1. **Log in.** `npx wrangler login` opens the browser. Success: `npx wrangler whoami` shows
   your email and account ID. A new account picks its workers.dev subdomain the first time you
   open Workers & Pages in the dashboard.

2. **Create the database.** `npx wrangler d1 create kort-nyhet`. It prints a `database_id`.
   Paste it into the `env.production` block of **both** `apps/reader/wrangler.jsonc` and
   `apps/admin/wrangler.jsonc`, replacing `00000000-0000-0000-0000-000000000000`. Leave the
   top-level one as it is: that is the local dev database.

3. **Create the image bucket.** Turn on R2 once in the dashboard (R2 Object Storage; it may ask
   for a card although 10 GB a month is free), then `npx wrangler r2 bucket create kort-nyhet-images`.
   Success: `npx wrangler r2 bucket list` shows `kort-nyhet-images`.

4. **Create the tables.** `npm run db:migrate:remote`, and answer yes. Success: `0001_init.sql` is
   listed with ✅.

5. **Add yourself as the first admin** (use the email you will log in with):
   ```sh
   npx wrangler d1 execute DB --remote --env production -c apps/reader/wrangler.jsonc --command "INSERT INTO editors (email, role) VALUES ('you@example.com', 'admin')"
   ```
   Add categories in the admin later. Never run the dev seed (`seed/dev.sql`) against production.

6. **Deploy both Workers.** `npm run deploy` builds each app for production and runs
   `wrangler deploy`. Success: it prints two URLs, `kort-nyhet.<subdomain>.workers.dev` and
   `kort-nyhet-admin.<subdomain>.workers.dev`. Note them.

7. **Put the admin behind Cloudflare Access**
   ([docs](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)):
   - Dashboard > Workers & Pages > `kort-nyhet-admin` > Access (older dashboards: Settings >
     Domains & Routes) > Protect this Worker behind Access > All traffic.
   - Allow only your editors: in Zero Trust > Access > Policies, give the policy an **Emails**
     rule with each editor's address. Login is a one-time PIN sent to that email.
   - Copy two values into `env.production.vars` in `apps/admin/wrangler.jsonc`:
     `ACCESS_TEAM_DOMAIN` from Zero Trust > Settings (looks like `yourteam.cloudflareaccess.com`)
     and `ACCESS_AUD` from Zero Trust > Access > Applications > (the kort-nyhet-admin app) >
     Application Audience (AUD) Tag. Neither is a secret, so committing them is fine.
   - Deploy the admin again: `npm run deploy -w apps/admin`.

   Until these two values are set, every `/api/admin/*` call answers 401, so the admin cannot be
   used without Access.

8. **Check.**
   - The reader URL opens without a login and shows the (empty) feed.
   - The admin URL asks for an email and a PIN first; an email not on the list is refused.
   - After login, `https://kort-nyhet-admin.<subdomain>.workers.dev/api/admin/me` shows your
     email and role `admin`.
   - Create a category and a card in the admin, publish it, and the reader shows it within 30 s.

## Demo content (optional)

To fill the live app with 24 Norwegian example cards (3 shared illustrations we drew ourselves),
run `npm run demo:add` after step 6. It adds the six standard categories if they are missing,
uploads the images to R2 under `demo/` and publishes the cards (marked `created_by = 'demo'`).
Running it again replaces the demo cards instead of doubling them. `npm run demo:remove` deletes
only the demo cards and images; your own cards and the categories stay. Locally the same works
with `npm run demo:add:local` and `npm run demo:remove:local`. No editor rows are added.

## Real headlines from RSS (optional, testing only)

`npm run rss:add` fetches free RSS feeds (NRK for Innenriks, Utenriks, Sport, Kultur and
Teknologi, plus regjeringen.no, listed in `scripts/rss-feeds.json`) and publishes up to 8 cards
per feed (items with almost no summary are skipped; NRK has no Økonomi feed) with the real headline, a short
summary and a link to the article. Feed pictures are never used. With a free Pexels key
(below) each card gets a matching stock photo, searched from the headline words (R2
`rss/pexels-*.jpg`, photographer credited in the alt text); without a key, or when nothing
matches, cards get our 3 demo illustrations (R2 `rss/`). Cards are marked `created_by = 'rss'`; running it again replaces
them with the latest headlines, and `npm run rss:remove` deletes only them. Run it from your
Mac. `npm run rss:check` only prints what it would add. Locally: `rss:add:local` /
`rss:remove:local`. NRK's text belongs to NRK: keep this to a test copy you don't share
publicly, and remove it before launch.

Stock photos are illustrations, not pictures of the actual event, so a photo can look
unrelated. To turn them on (free, takes 2 minutes):

1. Make a free account at https://www.pexels.com/join and log in.
2. Open https://www.pexels.com/api/new/, fill in the short form (for example "Testing a
   news card app") and accept the terms. Your API key is shown on that page; copy it.
3. In Terminal, in the repo folder (`cd ~/Documents/GitHub/kort-nyhet`), save it in a file
   called `rss.env`, which Git ignores (replace `paste-your-key-here`):
   `echo 'PEXELS_API_KEY=paste-your-key-here' > rss.env`
4. Run `npm run rss:check` to see which photo each card would get, then `npm run rss:add`.

The free key allows 200 searches an hour; one import uses about 40-120. If the limit is hit,
the remaining cards simply get the demo illustrations.

## Automatic deploys from GitHub (optional)

`.github/workflows/ci.yml` runs typecheck and tests on every pull request and push. On `main`
it also applies remote migrations and deploys both Workers, but only once these repository
secrets exist (GitHub > Settings > Secrets and variables > Actions); until then the deploy job
is skipped:

- `CLOUDFLARE_ACCOUNT_ID`: from `npx wrangler whoami`.
- `CLOUDFLARE_API_TOKEN`: dashboard > My Profile > API Tokens > Create Token > "Edit Cloudflare
  Workers" template, then add the permission Account > D1 > Edit.

Do steps 1 to 8 by hand first, and commit the `database_id` and Access values, because the
workflow deploys exactly what is in the repository.

## Adding a domain later

When you own `kortnyhet.no`:

1. Add the domain to Cloudflare (Websites > Add a domain) and switch its nameservers.
2. Attach custom domains: Workers & Pages > `kort-nyhet` > Domains & Routes > Add > Custom
   domain `kortnyhet.no` (and `www.kortnyhet.no`, with a redirect rule to the bare domain);
   `kort-nyhet-admin` gets `admin.kortnyhet.no`.
3. Make sure Access covers `admin.kortnyhet.no` (the Worker-level protection covers its custom
   domains; check that the AUD is unchanged, or update `ACCESS_AUD`).
4. Set `"workers_dev": false` in both `env.production` blocks and deploy, so only the domain
   answers.

No code changes are needed: both apps use relative URLs.
