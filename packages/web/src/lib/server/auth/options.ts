import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import type { BetterAuthOptions } from "better-auth";
import type { Db } from "../db/client";
import * as schema from "../db/schema";

export type AuthConfig = {
  db: Db;
  /** Where the app is served, e.g. `http://localhost:5173`. OAuth callback URLs are built from it. */
  baseURL: string;
  secret: string;
  google: { clientId: string; clientSecret: string };
};

/**
 * Better Auth options shared by the app and tests. No `$app` imports, so the Better Auth CLI
 * and Vitest can load it outside SvelteKit.
 */
export function authOptions({ db, baseURL, secret, google }: AuthConfig) {
  return {
    appName: "recommendo",
    baseURL,
    secret,
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    socialProviders: {
      google: { ...google, prompt: "select_account" },
    },
    // Every request checks the session, so for 5 minutes after each check it comes from a signed
    // cookie rather than a database query. A session ended elsewhere (signed out on another device)
    // can last that long here.
    session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
  } satisfies BetterAuthOptions;
}
