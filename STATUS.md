# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Run migrations `0002_preferences`, `0003_push_subscription`, `0004_content_kind` and `0005_rating` on dev by hand; prod gets them on the next push to `main`
- Set VAPID keys in Pulumi config and `.env`, then `pulumi up` (architecture.md, one-time setup step 6)
- Check install, offline, a test notification and the update banner on iPhone and Android against production, and on Android the Add content and Share shortcuts and sharing to recommendo (`about://webapks` → Update, or reinstall, to pick up the manifest)
- Notification triggers: what recommendo notifies about
- Decide where to link `/discover` from

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- Scrolling down, Recommend-o vanishes in a soft vignette that closes in on his eyes, which stay showing until they go under the page's first sign or off the top (25rem of scroll on phones, 39rem from `sm`) — 2026-12-20
- Switching between Recommended and To consume, on `/me` and `/@handle`, keeps the page where it was scrolled to; links point with manicules ☞ (☜ back to Recommended) instead of arrows, on `/me`, `/@handle`, the home page and `/discover`; a link's underline stops before the hand — 2026-12-20
- On `/me`, the link to the other list sits 4px below the top of the list's sign, at the billboard's right edge; phones say "Recs ☞" and "Want ☞"; the gap between the add panel and the list's sign is 22px at every width — 2026-12-20
- Settings shows the Deployed build and the installed Service worker's build, plus "new build installing/waiting" when one hasn't taken over yet; workers from before this change show "no answer" — 2026-12-20
- A banner across the top says "A new version of recommendo is ready." when a newer deploy exists; Update moves the service worker over too, then reloads. Settings shows the running version, e.g. `4dab447 · 19 Dec, 3:58 pm` — 2026-12-19
