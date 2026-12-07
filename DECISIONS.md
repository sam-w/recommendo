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
