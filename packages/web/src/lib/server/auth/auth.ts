import {
  BETTER_AUTH_SECRET,
  BETTER_AUTH_URL,
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
} from "$app/env/private";
import { getRequestEvent } from "$app/server";
import { betterAuth } from "better-auth";
import { sveltekitCookies } from "better-auth/svelte-kit";
import { data } from "../db";
import { authOptions } from "./options";

export const auth = betterAuth({
  ...authOptions({
    db: data.db,
    baseURL: BETTER_AUTH_URL,
    secret: BETTER_AUTH_SECRET,
    google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET },
  }),
  // Lets `auth.api` calls made from form actions set cookies on the SvelteKit response.
  plugins: [sveltekitCookies(getRequestEvent)],
});
