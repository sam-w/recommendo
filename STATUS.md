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
- Decide where to link `/discover` from

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- `/discover` (not linked yet): everyone with a handle as a fortune card headed "n recommendations from: @handle", fanning up to 3 God-tier posters — 2026-12-15
- Footer: where-to-watch attribution (JustWatch, Movie of the Night) moved there from list pages; theme switcher and Settings sit above its rule — 2026-12-14
- Hidden-content panel says "because you've excluded X, Y and Z" and shows the hidden content's posters at half size, each with its title and year in a tip — 2026-12-14
- Comedy mask sits before the title with 4px right padding, 25% smaller, aligned like the rating hearts — 2026-12-14
- Ratings show anatomical hearts (`RatingHearts`), each slightly larger than the last, instead of stars — 2026-12-10
