# Decisions

> High-level design choices made by the user. One line each. Implementation detail and agent choices are not recorded here; Entire holds session context. Rules are in CLAUDE.md.

- 2026-12-07: Host on Vercel; Svelte 5 + SvelteKit app whose server code calls the datastore directly (no separate API service).
