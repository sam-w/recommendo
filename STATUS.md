# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Milestone 6: preview-deploy sign-in, polish

## Waiting on you

- First deploy: one-time setup, `pulumi up`, migrations, push (docs/architecture.md → "One-time setup")
- Fill in the Integration tests section of CLAUDE.md

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- Component library in `src/lib/ui` (Tailwind, dark carnival theme: curtains, Recommend-o, lit billboard, parchment cards), previewed at `/dev/ui`; all pages restyled; sort, group, edit and save keep the scroll position — 2026-12-07
- `packages/infra` Pulumi program: Vercel project `recommend-o`, 4 Turso databases + tokens, env vars per target; functions in `syd1` — 2026-12-07
- List sort (recently added, release date) and grouping (service, genre, status) via `?sort=` / `?group=`; genres and status cached from TMDB — 2026-12-07
- Better Auth + Google sign-in working locally: session in `locals`, `/welcome` handle claim, `/me` uses the signed-in user (no more `@test`), `/sign-out` — 2026-12-07
- `pnpm worktree:new` / `pnpm worktree:delete` (`packages/dev-tools`) — 2026-12-07
