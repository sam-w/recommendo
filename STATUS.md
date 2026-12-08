# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Run migrations `0002_preferences` and `0003_push_subscription` on dev, then prod, before deploying
- Set VAPID keys in Pulumi config and `.env`, then `pulumi up` (architecture.md, one-time setup step 6)
- Check install, offline and a test notification on iPhone and Android against production
- Notification triggers: what recommendo notifies about

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- `pnpm lint` clean: four warnings in `lib/ui` (Stage, Bulbs, bulbs, curtain) fixed — 2026-12-09
- Installable PWA: Recommend-o icon and manifest; service worker keeps own lists readable offline (write controls hidden, cleared on sign-out); notification opt-in on `/settings` with a test notification — 2026-12-08
- Hidden-content panel says "pieces of content"; Recommend-o isn't a link on `/me` — 2026-12-08
- JSON export/import of both lists on `/settings` (`/me/export`, `?/import` merges by show), to sync environments — 2026-12-08
- Hide streaming services: viewers hide a service from its group heading, which drops its badges, group and content only on it; a bottom panel counts what's hidden; unhide at `/settings`; saved to the account, or a cookie when signed out — 2026-12-08
