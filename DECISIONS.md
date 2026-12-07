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
- 2026-12-07: No design or layout work beyond the bare minimum until the data is in place; pages show data in the most basic, unformatted way.
- 2026-12-07: Use TMDB as the TV show metadata source (sites like IMDb block link unfurling).
- 2026-12-07: TMDB fills in missing show details, but details from a primary source win where they conflict. Primary sources are an explicit list: Netflix, Apple TV, Prime Video, Stan, ABC iview (Aus), HBO Max to start.
- 2026-12-07: Users review and approve collected show details before anything is saved. For the description they choose between the primary source's text and TMDB's (the default follows the primary-source rule).
- 2026-12-07: A user can recommend each show (by TMDB id) only once.
- 2026-12-07: Get the app working locally before sign-in: `/me` edits a hard-coded `@test` user's list until Better Auth is added.
- 2026-12-07: Users can edit a saved recommendation's note and description. The description can be re-picked from freshly fetched sources or written as free text, and free text is also an option when adding.
