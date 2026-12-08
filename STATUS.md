# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Run migration `0001_consumed` (adds `consumed_at`, moves existing shows to Recommended) on dev, then prod, before merging
- Milestone 6: preview-deploy sign-in, polish
- Export-upload import: get one real data export per service (Australian account) before writing parsers

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- To consume and Recommended lists: `/me` and `/@handle/to-consume` show To consume, `/me/recommended` and `/@handle` show Recommended; consumed checkbox on add, move/"didn't like" card actions, "content" copy, homepage subtitle "Infinite content awaits" — 2026-12-08
- Find button as tall as its input; Recommend-o fades from 150px of scroll until 75% of the screen height; group counts smaller, in cream body font (Marquee `count`) — 2026-12-08
- Simpler frontend: page and card colours through `--accent`/`--error`, bulb theme in app.css, one aged-brass utility, Button materials in its styles, one `listHref` for list links, one grouped-list path, readable "Not saved" messages, Marquee `icon`, Panel heading level — 2026-12-08
- Bulb chase redraws only the ring (60% cheaper per frame mid-board), flicker on a timer; Recommend-o sharper at full resolution, without the grey edge; sessions cached in a cookie; /me queries in parallel; where-to-watch row holds its height; per-card loaders wait 300ms — 2026-12-08
- Research: streaming data exports. Netflix and Apple TV include watch history; Prime Video reportedly does; HBO Max and Disney+ contents unknown — 2026-12-08
