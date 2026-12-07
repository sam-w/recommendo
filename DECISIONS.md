# Decisions

> High-level design choices made by the user. One line each. Implementation detail and agent choices are not recorded here; Entire holds session context. Rules are in CLAUDE.md.

- 2026-12-07: Host on Vercel; Svelte 5 + SvelteKit app whose server code calls the datastore directly (no separate API service).
- 2026-12-07: Datastore is Turso (libSQL/SQLite).
- 2026-12-07: Auth is Better Auth with Google sign-in only; auth tables live in our own database.
- 2026-12-07: IaC is Pulumi in TypeScript.
- 2026-12-07: No friend graph yet. Each user keeps one recommendations list; anyone with the URL can read it, writing needs sign-in.
- 2026-12-07: Public lists are addressed by user handle (`/@handle`), not an unguessable link.
- 2026-12-07: One list per user for now; multiple named lists may come later.
- 2026-12-07: Each recommendation has kind, title, link and note, plus metadata (title, image) auto-fetched from the link. (superseded 2026-12-07)
- 2026-12-07: Launch on the Vercel subdomain; custom domain later.
- 2026-12-07: TV shows only to start: no content-type field. Each recommendation has title, link and note, plus metadata (title, image) auto-fetched from the link.
- 2026-12-07: No design or layout work beyond the bare minimum until the data is in place; pages show data in the most basic, unformatted way. (superseded 2026-12-07)
- 2026-12-07: Use TMDB as the TV show metadata source (sites like IMDb block link unfurling).
- 2026-12-07: TMDB fills in missing show details, but details from a primary source win where they conflict. Primary sources are an explicit list: Netflix, Apple TV, Prime Video, Stan, ABC iview (Aus), HBO Max to start.
- 2026-12-07: Users review and approve collected show details before anything is saved. For the description they choose between the primary source's text and TMDB's (the default follows the primary-source rule).
- 2026-12-07: A user can recommend each show (by TMDB id) only once.
- 2026-12-07: Users can edit a saved recommendation's note and description. The description can be re-picked from freshly fetched sources or written as free text, and free text is also an option when adding.
- 2026-12-07: Each recommendation shows where to watch it in Australia (Australian services to start): free (including ad-supported) and subscription services only, no rent or buy.
- 2026-12-07: Where-to-watch services come from TMDB (JustWatch data), with per-service deep links from Movie of the Night's Streaming Availability API.
- 2026-12-07: Ad tiers and add-on channels (e.g. Netflix with Ads, Binge via Prime Video) are shown as their base service.
- 2026-12-07: Data fetched from other services is cached in Turso, in a database separate from user data so it can be cleared safely; Vercel's caches lose entries, which would spend Movie of the Night quota.
- 2026-12-07: Lists sort by most recently added (default) or by release date, newest first, using the show's first air date.
- 2026-12-07: Lists can be grouped by service (free services included), genre or status; a show on several services or in several genres appears in each group.
- 2026-12-07: Status groups are Ongoing, Ended and Cancelled, with Ended and Cancelled kept apart.
- 2026-12-07: Start on UI design: a shared component library in `src/lib/ui` with a dev-only `/dev/ui` preview page, styled with Tailwind CSS.
- 2026-12-07: Dark carnival theme: near-black background, flowing burgundy curtains framing the page, Recommend-o (a carnival fortune-telling machine) pictured at the top, and the list shown as a wooden billboard ringed with lightbulbs, each show a card on it.
- 2026-12-07: Run in Sydney: Turso group in `aws-ap-southeast-2`, Vercel functions in `syd1`, close to Australian users.
- 2026-12-07: The Vercel project is `recommend-o` (so `recommend-o.vercel.app`) on a personal Hobby account, deploying from `sam-w/recommendo`.
- 2026-12-07: List cards have a dark mode that follows the device's light/dark setting by default; a toggle on the list overrides it and is remembered. (superseded 2026-12-07)
- 2026-12-07: List cards have a dark mode that follows the device's light/dark setting by default; a subtle icon-only toggle in the footer overrides it and is remembered.
- 2026-12-07: Fonts: playbill-style Rye for titles (a size larger on list cards); Fraunces serif for body text, chosen over a set of sans-serif and serif options.
- 2026-12-07: Lists are grouped by service by default.
- 2026-12-07: Service group headers show each service's official logo (from TMDB), tinted to the theme.
- 2026-12-08: Marquee bulbs follow the card light/dark theme: always lit in light mode; in dark mode they chase, dimmed by 30%.
- 2026-12-08: In both themes each marquee bulb flickers at random about every 10s: if lit, it brightens 10%, dims 10%, then settles. (superseded 2026-12-08)
- 2026-12-08: In both themes each marquee bulb flickers at random about every 10s: if lit, it brightens 15%, dims 15%, then settles.
- 2026-12-08: The billboard keeps its plain wood frame; to stop it looking washed out, bulb light multiplies with the surface it falls on and fades out within 80% of its earlier reach.
