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

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- Ratings show anatomical hearts (`RatingHearts`), each slightly larger than the last, instead of stars — 2026-12-10
- To consume cards drop "Consumed and didn't like"; Edit has a fountain pen nib icon and "Consumed and recommended" an anatomical heart, both traced from reference images; card action buttons are medium size; buttons and icons tightened (less padding, icons cropped to content) — 2026-12-10
- Skull icon on destructive buttons traced from a reference image (three-quarter profile, single path) — 2026-12-10
- Comedy mask icon traced from a reference image: upright, flat, single path — 2026-12-10
- Card layout: where to watch above the description without Free/Subscription labels; on phones the description and buttons span the card under the poster; poster 125px (75px on phones) and links to TMDB (TMDB text link removed) — 2026-12-10
