# web

The recommendo SvelteKit app. Architecture: [docs/architecture.md](../../docs/architecture.md).

```sh
cp .env.example .env      # local SQLite file, no Turso needed; fill in the auth values
pnpm --filter web dev     # http://localhost:5173
pnpm --filter web db:generate   # after changing src/lib/server/db/schema.ts
pnpm --filter web db:migrate    # applies migrations to DATABASE_URL
```
