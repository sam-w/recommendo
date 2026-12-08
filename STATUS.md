# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Run migration `0002_preferences` (adds `preferences`) on dev, then prod, before deploying

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- JSON export/import of both lists from quiet links in the `/me` footer (`/me/export`, `?/import` merges by show), to sync environments — 2026-12-08
- Hide streaming services: viewers hide a service from its group heading, which drops its badges, group and content only on it; a bottom panel counts what's hidden; unhide at `/settings`; saved to the account, or a cookie when signed out — 2026-12-08
- To consume and Recommended lists: `/me` and `/@handle/to-consume` show To consume, `/me/recommended` and `/@handle` show Recommended; consumed checkbox on add, move/"didn't like" card actions, "content" copy, homepage subtitle "Infinite content awaits" — 2026-12-08
- Find button as tall as its input; Recommend-o fades from 150px of scroll until 75% of the screen height; group counts smaller, in cream body font (Marquee `count`) — 2026-12-08
- Simpler frontend: page and card colours through `--accent`/`--error`, bulb theme in app.css, one aged-brass utility, Button materials in its styles, one `listHref` for list links, one grouped-list path, readable "Not saved" messages, Marquee `icon`, Panel heading level — 2026-12-08
