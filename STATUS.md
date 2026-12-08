# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

- Hide streaming services: per-viewer preference (account or cookie), hide from service heading, unhide at `/settings` — branch `main` — started 2026-12-08
- JSON export/import of own lists from the `/me` footer, to sync environments — branch `main` — started 2026-12-08

## Next

_Nothing queued._

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- Hide streaming services: viewers hide a service from its group heading, which drops its badges, group and content only on it; a bottom panel counts what's hidden; unhide at `/settings`; saved to the account, or a cookie when signed out — 2026-12-08
- To consume and Recommended lists: `/me` and `/@handle/to-consume` show To consume, `/me/recommended` and `/@handle` show Recommended; consumed checkbox on add, move/"didn't like" card actions, "content" copy, homepage subtitle "Infinite content awaits" — 2026-12-08
- Find button as tall as its input; Recommend-o fades from 150px of scroll until 75% of the screen height; group counts smaller, in cream body font (Marquee `count`) — 2026-12-08
- Simpler frontend: page and card colours through `--accent`/`--error`, bulb theme in app.css, one aged-brass utility, Button materials in its styles, one `listHref` for list links, one grouped-list path, readable "Not saved" messages, Marquee `icon`, Panel heading level — 2026-12-08
- Bulb chase redraws only the ring (60% cheaper per frame mid-board), flicker on a timer; Recommend-o sharper at full resolution, without the grey edge; sessions cached in a cookie; /me queries in parallel; where-to-watch row holds its height; per-card loaders wait 300ms — 2026-12-08
