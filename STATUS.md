# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Run migrations `0002_preferences`, `0003_push_subscription` and `0004_content_kind` on dev, then prod, before deploying
- Set VAPID keys in Pulumi config and `.env`, then `pulumi up` (architecture.md, one-time setup step 6)
- Check install, offline and a test notification on iPhone and Android against production
- Notification triggers: what recommendo notifies about
- Check on a phone that scrolling past the bulbs no longer shears or flickers

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- A card's "Where to watch" link is now a ☞, named "All ways to watch, on TMDB" — 2026-12-09
- Card action buttons line up: Edit, move and Delete share a top edge (`routes/me/ItemAction`) — 2026-12-09
- Sad clown group icon (`assets/sad-clown.svg`) redrawn as a painted bust: tilted white face, drooping blue eyes, tiny green top hat, ruff and bow tie — 2026-12-09
- Comedy content has a carved, tilted comedy theatre mask (`ui/ComedyIcon`) next to its title, labelled "Comedy" on hover, focus or tap (`ui/Tip`) — 2026-12-09
- One group per item: by genre, basic genres only when alone; by service or genre, the group the most items share. Algorithm in `lib/grouping.ts` — 2026-12-09
