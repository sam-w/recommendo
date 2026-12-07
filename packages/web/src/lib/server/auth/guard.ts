import { redirect } from "@sveltejs/kit";

/** The signed-in user, or a redirect to the landing page. Call it in every private load and action. */
export function requireUser(locals: App.Locals): NonNullable<App.Locals["user"]> {
  if (!locals.user) redirect(303, "/");
  return locals.user;
}
