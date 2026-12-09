# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

- One group per item when grouping by service or genre — branch `main` — started 2026-12-09

## Next

- Run migrations `0002_preferences`, `0003_push_subscription` and `0004_content_kind` on dev, then prod, before deploying
- Set VAPID keys in Pulumi config and `.env`, then `pulumi up` (architecture.md, one-time setup step 6)
- Check install, offline and a test notification on iPhone and Android against production
- Notification triggers: what recommendo notifies about
- Check on a phone that scrolling past the bulbs no longer shears or flickers

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- Movies alongside TV: Add content searches both, a TV / Movies switch (wood-type TV and clapperboard icons) in each list's sign, no Status grouping for movies; data keyed by kind and TMDB id — 2026-12-09
- Marquee bulbs light each half of the chase with one layer per kind again, not split into bands: a third of the composited layers, for phones' scroll flicker — 2026-12-09
- pnpm runs scripts on Node 24 whatever the shell's Node (`devEngines.runtime`) — 2026-12-09
- `pnpm lint` clean: four warnings in `lib/ui` (Stage, Bulbs, bulbs, curtain) fixed — 2026-12-09
- Installable PWA: Recommend-o icon and manifest; service worker keeps own lists readable offline (write controls hidden, cleared on sign-out); notification opt-in on `/settings` with a test notification — 2026-12-08
