# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

- Refactor for readability: shared helpers, split `recommendations.ts`, `list-view.ts` and `RecommendationList.svelte` — branch `main` — started 2026-12-10

## Next

- Run migrations `0002_preferences`, `0003_push_subscription`, `0004_content_kind` and `0005_rating` on dev, then prod, before deploying
- Set VAPID keys in Pulumi config and `.env`, then `pulumi up` (architecture.md, one-time setup step 6)
- Check install, offline and a test notification on iPhone and Android against production
- Notification triggers: what recommendo notifies about
- Check on a phone that scrolling past the bulbs no longer shears or flickers

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- Optional star ratings on Recommended, at most 5 God-tier per kind with a swap, and Group by Rating (`lib/rating.ts`, `routes/me/RatingPicker`) — 2026-12-09
- A card's "Where to watch" link is now a ☞, named "All ways to watch, on TMDB" — 2026-12-09
- Card action buttons line up: Edit, move and Delete share a top edge (`routes/me/ItemAction`) — 2026-12-09
- Sad clown group icon (`assets/sad-clown.svg`) redrawn as a painted bust: tilted white face, drooping blue eyes, tiny green top hat, ruff and bow tie — 2026-12-09
- Comedy content has a carved, tilted comedy theatre mask (`ui/ComedyIcon`) next to its title, labelled "Comedy" on hover, focus or tap (`ui/Tip`) — 2026-12-09
