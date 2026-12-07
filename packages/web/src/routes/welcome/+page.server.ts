import { fail, redirect } from "@sveltejs/kit";
import { requireUser } from "#lib/server/auth/guard.ts";
import { data } from "#lib/server/db/index.ts";
import { getProfile, setHandle, suggestHandle } from "#lib/server/profiles.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
  const user = requireUser(locals);
  if (await getProfile(data, user.id)) redirect(303, "/me");
  return { suggestion: suggestHandle(user.email) };
};

export const actions = {
  default: async ({ locals, request }) => {
    const user = requireUser(locals);
    const value = (await request.formData()).get("handle");
    const handle = typeof value === "string" ? value : "";
    const result = await setHandle(data, user.id, handle);
    if (!result.ok) return fail(400, { handle, error: result.error });
    return redirect(303, "/me");
  },
} satisfies Actions;
