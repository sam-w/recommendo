import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  DATABASE_URL: {
    description: "libSQL URL: `file:local.db` locally, `libsql://…` for Turso.",
  },
  DATABASE_AUTH_TOKEN: {
    description: "Turso database token. Not needed for local `file:` databases.",
    schema: (value) => value,
  },
});
