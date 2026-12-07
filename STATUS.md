# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Milestone 6: preview-deploy sign-in, polish

## Waiting on you

_Nothing._

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- Dark mode for list cards: follows the device, Auto/Light/Dark toggle on the list remembered in a cookie — 2026-12-07
- Component library in `src/lib/ui` (Tailwind, dark carnival theme: curtains, Recommend-o, lit billboard, parchment cards), previewed at `/dev/ui`; all pages restyled; sort, group, edit and save keep the scroll position — 2026-12-07
- Milestone 4: live at https://recommend-o.vercel.app. `packages/infra` Pulumi program: Vercel project `recommend-o`, 4 Turso databases + tokens, env vars per target; functions in `syd1` — 2026-12-07
- List sort (recently added, release date) and grouping (service, genre, status) via `?sort=` / `?group=`; genres and status cached from TMDB — 2026-12-07
- Better Auth + Google sign-in working locally: session in `locals`, `/welcome` handle claim, `/me` uses the signed-in user (no more `@test`), `/sign-out` — 2026-12-07
