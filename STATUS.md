# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Run migrations `0002_preferences`, `0003_push_subscription`, `0004_content_kind` and `0005_rating` on dev, then prod, before deploying
- Set VAPID keys in Pulumi config and `.env`, then `pulumi up` (architecture.md, one-time setup step 6)
- Check install, offline and a test notification on iPhone and Android against production
- Notification triggers: what recommendo notifies about
- Check on Android Chrome (dark mode) that scrolling no longer shears or flickers, cards no longer vanish mid-chase, and the bulb glare over the board's edge looks right

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- Bulb ring draws above the board's content, so cards stay out of their own compositor layer (they vanished mid-chase on Android Chrome) — 2026-12-10
- Show → Content rename for code covering TV and movies: `AddContent`, `lib/server/content/details.ts`, `TmdbContent`, `ContentDetails`, add-form field `query` — 2026-12-10
- `/dev/ui` previews every component prop (Panel `above`, Billboard `cover`, Loading `delay`, GroupIcon `size`, Bulbs `animated={false}`, …); unused `app.css` colours removed — 2026-12-10
- Readability refactor: shared server helpers, validation in `recommendation-input.ts`, live clients in `server/live.ts`, `list-view.ts` split into `grouping.ts` and `streaming.ts`, `RecommendationCard` and `GroupHeading` out of `RecommendationList` — 2026-12-10
- Optional star ratings on Recommended, at most 5 God-tier per kind with a swap, and Group by Rating (`lib/rating.ts`, `routes/me/RatingPicker`) — 2026-12-09
