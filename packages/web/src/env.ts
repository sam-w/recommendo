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
  BETTER_AUTH_URL: {
    description:
      "Where the app is served, e.g. `http://localhost:5173`. OAuth callback URLs are built from it.",
    schema: (value) => {
      if (!value || !/^https?:\/\/[^/]+$/.test(value)) {
        throw new Error(
          "BETTER_AUTH_URL must be an http(s) origin with no path, e.g. http://localhost:5173",
        );
      }
      return value;
    },
  },
  BETTER_AUTH_SECRET: {
    description: "Signs session cookies. At least 32 random characters; different per environment.",
    schema: (value) => {
      if (!value || value.length < 32)
        throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");
      return value;
    },
  },
  GOOGLE_CLIENT_ID: {
    description: "Google OAuth web client id (Google Auth Platform → Clients).",
  },
  GOOGLE_CLIENT_SECRET: {
    description: "Google OAuth web client secret.",
  },
});
