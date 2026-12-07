import { redirect } from "@sveltejs/kit";
import { auth } from "#lib/server/auth/auth.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals }) => ({
  signedIn: locals.user !== undefined,
});

export const actions = {
  signIn: async () => {
    const { url } = await auth.api.signInSocial({
      body: { provider: "google", callbackURL: "/me", newUserCallbackURL: "/welcome" },
    });
    if (!url) throw new Error("Google sign-in returned no redirect URL");
    redirect(303, url, { external: ["https://accounts.google.com"] });
  },
} satisfies Actions;
