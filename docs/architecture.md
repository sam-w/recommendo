# Architecture

What the code doesn't tell you: conventions, external constraints, operations and risks. Design choices and their reasons are in [DECISIONS.md](../DECISIONS.md).

## Conventions

- Use load functions and form actions, not remote functions (still experimental).
- Every load or action that reads private data or writes checks the session itself; layouts are not an auth boundary.
- Fetch user-supplied URLs only through `lib/server/unfurl`. Its guards keep requests off private addresses, including through redirects and DNS rebinding.
- Every `lib/ui` component and variant is previewed at `/dev/ui`.
- Inside a card, use the `--card-*` colour variables and the `card-dark` variant, not `dark:`, so it follows the card's theme rather than the device's.

## Data model

- libSQL enforces foreign keys by default (stock SQLite does not), so `cascade` works without a pragma.
- `preferences` gets a new column for each new preference.
- TMDB ids are only unique within a kind (TV or movie), so every key on one includes `kind`: the user database's unique index, the cache tables, and per-title maps (`contentKey`).
- Multiple lists later: add a `list` table and backfill one default list per user; `/@handle` keeps pointing at the default list.

## External services

- TMDB's terms require attribution in the app (its logo and "This product uses the TMDB API but is not endorsed or certified by TMDB"). Its licence is non-commercial only.
- Where-to-watch data needs attribution: JustWatch (TMDB's terms) and "Streaming Availability API by Movie of the Night" linking to <https://www.movieofthenight.com/about/api>. Both are in the site footer, with TMDB's.
- Sites behind bot protection (IMDb, TMDB and Trakt at the time of writing) can't be unfurled.

## Environments

- Previews share the dev databases (`recommendo-dev`, `recommendo-cache-dev`).
- Previews can't sign in. Preview sign-in through `oAuthProxy` is parked, so previews get the production `BETTER_AUTH_URL` and Google client: they render, but sign-in fails. Turning it on would add `OAUTH_PROXY_SECRET`.

## Deploying

Pushing `main` deploys. Vercel builds with `build:vercel` (set in `packages/web/vercel.json`), which in production builds runs pending migrations against prod once `vite build` has succeeded. A failed migration fails the build, so the live deployment stays as it was.

`pnpm deploy:wait` finds the newest commit on GitHub's `main` and waits for its deployment to finish. It reads the commit status the Vercel GitHub app sets, so it needs `gh auth login` but no Vercel token.

## Migrations

Migrations are expand/contract, so the deployed code keeps working while they run. Production builds run them against prod (see Deploying). Preview builds don't, because they share the dev database and would race on it, so a human runs them against dev by hand.

From `packages/infra`, for dev (use `prodDatabaseUrl` and `prodDatabaseAuthToken` for prod):

```sh
DATABASE_URL=$(pulumi stack output devDatabaseUrl) \
DATABASE_AUTH_TOKEN=$(pulumi stack output --show-secrets devDatabaseAuthToken) \
pnpm --filter web db:migrate
```

## Infrastructure (`packages/infra`)

- All four Turso databases are in one existing group (config `tursoGroup`). The group sets the region, and the free plan allows only one group.
- Google OAuth clients can't be created by IaC; their credentials go into Pulumi config secrets.

### One-time setup (human, about 45 minutes)

1. **Pulumi:** run `pulumi login`, then `pulumi stack init prod` in `packages/infra`.
2. **Turso group:** a new account has none, so create one in Sydney: `turso group create default --location aws-ap-southeast-2`. Check that `turso db locations` lists that location first. If the account already has a group somewhere else and it's empty, destroy it first with `turso group destroy <name>`, since the free plan allows only one group.
3. **Turso token:** `turso auth api-tokens mint pulumi --org <org>`. The scopes it needs are read, db:create, db:delete and db:mint-token.
4. **Vercel:** create a token (Account Settings → Tokens), then install the Vercel GitHub app with access to `sam-w/recommendo`.
5. **Google Auth Platform:** create a prod web client.
   - JavaScript origin: `https://recommend-o.vercel.app`.
   - Redirect: `https://recommend-o.vercel.app/api/auth/callback/google`.
   - The dev client (redirect `http://localhost:5173/api/auth/callback/google`) stays in `.env`.
6. **Config:** run these in `packages/infra`. `--secret` with no value prompts for it, which keeps secrets out of shell history.

   ```sh
   pulumi config set turso:organization <org>
   pulumi config set --secret turso:apiToken
   pulumi config set --secret vercel:apiToken
   pulumi config set googleClientId <prod client id>
   pulumi config set --secret googleClientSecret
   pulumi config set --secret tmdbApiToken
   pulumi config set --secret motnApiKey
   pulumi config set vapidPublicKey <public key>
   pulumi config set --secret vapidPrivateKey
   pulumi config set vapidSubject mailto:<address>
   ```

   Generate the VAPID pair with `pnpm --filter web exec web-push generate-vapid-keys`. Put the same three values in `packages/web/.env` to try push locally. The service worker's own notifications, about newly streaming content, work without them.

7. **Create everything:** run `pulumi up`, then run the migrations against dev (see Migrations).
8. **Deploy:** push `main` (see Deploying). If `recommend-o.vercel.app` was taken, Vercel assigns another domain; change `PRODUCTION_ORIGIN` in `index.ts` and the Google client to match.

## Testing

Later: one Playwright smoke test using Better Auth `testUtils` session cookies.

## Risks

- The Turso Pulumi provider (`@celest-dev/pulumi-turso`) is a small project with one maintainer, and the bridged Terraform providers are deprecated. Fallback: create databases with `turso db create` and put the credentials in Pulumi config secrets.
- Supabase is acquiring Turso (announced 2026-10-02). Keeping the data layer plain SQLite via Drizzle keeps a move cheap.
- Google sign-in inside an app installed on iPhone may not come back to the app signed in, because iOS keeps a Home Screen app's cookies apart from Safari's. Untested; previews can't sign in, so it needs checking on production.
- Notifications about newly streaming content are checked in the background only through Periodic Background Sync, which only Chromium has, for installed apps, at intervals Chrome picks from how much the app is used. Elsewhere, including iPhone, the service worker checks only when an own list opens.
- Opaque image responses count heavily against storage quota in Chrome (about 7 MB each), hence the service worker's 300-image limit.
- `packages/web` and `packages/infra` pin TypeScript 6, because svelte-check and Pulumi need the classic TS API; the root is on TS 7. Unpin when both support TS 7.
- pnpm 12 on Vercel is untested. It goes through Corepack, which Vercel still marks experimental (`ENABLE_EXPERIMENTAL_COREPACK=1`). Fallback: set the project's `installCommand` to run pnpm 12 through `npx`.
