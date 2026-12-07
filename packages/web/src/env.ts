import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  DATABASE_URL: {
    description: "libSQL URL: `file:local.db` locally, `libsql://…` for Turso.",
  },
  DATABASE_AUTH_TOKEN: {
    description: "Turso database token. Not needed for local `file:` databases.",
    schema: (value) => value,
  },
  CACHE_DATABASE_URL: {
    description:
      "libSQL URL of the cache database (data fetched from TMDB etc., safe to clear): `file:cache.db` locally.",
  },
  CACHE_DATABASE_AUTH_TOKEN: {
    description: "Turso token for the cache database. Not needed for local `file:` databases.",
    schema: (value) => value,
  },
  TMDB_API_TOKEN: {
    description:
      "TMDB 'API Read Access Token' (themoviedb.org → Settings → API). Show lookup is off without it.",
    schema: (value) => value || undefined,
  },
  MOTN_API_KEY: {
    description:
      "Movie of the Night Streaming Availability API key (developers.movieofthenight.com). Without it, services have no deep links.",
    schema: (value) => value || undefined,
  },
});
