# Status

> What is being worked on right now, and what's next. A snapshot, not a log: edit in place, delete stale lines, keep it under ~40 lines. Rules are in CLAUDE.md.

## In progress

<!-- One line per active session: - <what> — branch `<branch>` — started YYYY-MM-DD -->

_Nothing in progress._

## Next

- Run migrations `0002_preferences`, `0003_push_subscription`, `0004_content_kind` and `0005_rating` on dev by hand; prod gets them on the next push to `main`
- Set VAPID keys in Pulumi config and `.env`, then `pulumi up` (architecture.md, one-time setup step 6)
- Check install, offline, a test notification and the update banner on iPhone and Android against production, and on Android the Share shortcut and sharing to recommendo (`about://webapks` → Update, or reinstall, to pick up the manifest)
- Try the newly streaming notification on Android (installed app; DevTools → Application → Periodic background sync → tag `availability`) and on iPhone (opening a list checks at most every 6 hours)
- Decide where to link `/discover` from

## Recently done

<!-- Last 5 only. Delete the oldest when adding a new one. -->

- With notifications on, a device is notified when something on To consume that streamed nowhere in Australia, or only on hidden services, starts streaming on a service the user hasn't hidden. The service worker checks: in the background on Chromium installed apps, otherwise when a list opens. Settings' Notifications panel shows for every signed-in user and works without VAPID keys; push is only used when they're set — 2026-12-20
- The installed app's icon offers only the Share my recommendations shortcut; Add content is gone — 2026-12-20
- Scrolling down, Recommend-o vanishes in a soft vignette that closes in on his eyes, which stay showing until they go under the page's first sign or off the top (25rem of scroll on phones, 39rem from `sm`) — 2026-12-20
- Switching between Recommended and To consume, on `/me` and `/@handle`, keeps the page where it was scrolled to; links point with manicules ☞ (☜ back to Recommended) instead of arrows, on `/me`, `/@handle`, the home page and `/discover`; a link's underline stops before the hand — 2026-12-20
- On `/me`, the link to the other list sits 4px below the top of the list's sign, at the billboard's right edge; phones say "Recs ☞" and "Want ☞"; the gap between the add panel and the list's sign is 22px at every width — 2026-12-20
