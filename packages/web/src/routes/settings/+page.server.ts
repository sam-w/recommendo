import { fail, redirect } from "@sveltejs/kit";
import { data } from "#lib/server/db/index.ts";
import {
  isServiceId,
  setViewerServiceHidden,
  viewerHiddenServices,
} from "#lib/server/preferences.ts";
import { AU_SERVICES } from "#lib/server/watch/services.ts";
import type { Actions, PageServerLoad, RequestEvent } from "./$types";

export const load: PageServerLoad = async ({ locals, cookies }) => {
  const ids = await viewerHiddenServices(data, { locals, cookies });
  return {
    signedIn: Boolean(locals.user),
    hiddenServices: ids.map((id) => ({
      id,
      // Providers missing from services.ts have no name stored, so they show by id.
      name: AU_SERVICES.find((service) => service.id === id)?.name ?? id,
    })),
  };
};

/**
 * Hides or unhides the form's `service` for whoever is viewing. Posted to from list pages too:
 * their form's `redirectTo` sends the browser back to the list.
 */
async function setHidden(event: RequestEvent, hidden: boolean) {
  const form = await event.request.formData();
  const service = form.get("service");
  if (typeof service !== "string" || !isServiceId(service)) {
    return fail(400, { error: "invalid_service" as const });
  }
  await setViewerServiceHidden(data, event, service, hidden);
  const back = sameSitePath(form.get("redirectTo"), event.url);
  if (back) redirect(303, back);
  return { service, hidden };
}

export const actions = {
  hide: (event) => setHidden(event, true),
  unhide: (event) => setHidden(event, false),
} satisfies Actions;

/** `value` as a path on this site, or null if it's missing or points elsewhere. */
function sameSitePath(value: FormDataEntryValue | null, url: URL): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  const target = new URL(value, url.origin);
  if (target.origin !== url.origin) return null;
  return `${target.pathname}${target.search}`;
}
