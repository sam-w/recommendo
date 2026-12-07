# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Milestone 3: Better Auth + Google locally; `/welcome`; `/me` uses the session user instead of `@test`
- Milestone 4: `packages/infra` (Pulumi), first prod deploy
- Milestone 6: preview-deploy sign-in, polish

## Waiting on you

- Fill in the Integration tests section of CLAUDE.md

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- `/me`: edit a saved item's note and description (re-fetched choices or free text); free-text description when adding — 2026-12-07
- Local UI, unstyled: `/me` (find, approve, add, delete as hard-coded `@test`, dev only), `/@handle` public list — 2026-12-07
- `pnpm worktree:new` / `pnpm worktree:delete` (`packages/dev-tools`) — 2026-12-07
- Recommendation schema settled (TMDB id, service, chosen description); data functions + tests updated, one per show per user — 2026-12-07
- TMDB show lookup: link/title resolver, primary-source merge with description choices, per-source integration tests; verified on real links — 2026-12-07
