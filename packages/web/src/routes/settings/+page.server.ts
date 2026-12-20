import { version } from "$app/env";
import { fail, redirect } from "@sveltejs/kit";
import { requireUser } from "#lib/server/auth/guard.ts";
import { data } from "#lib/server/db/index.ts";
import { formText } from "#lib/server/forms.ts";
import { importLists, type ImportResult } from "#lib/server/list-transfer.ts";
import {
  deleteSubscription,
  parseSubscription,
  push,
  saveSubscription,
  sendToUser,
} from "#lib/server/push/index.ts";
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
    /** Null when notifications aren't set up on this server, or nobody is signed in. */
    pushPublicKey: (locals.user && push?.publicKey) ?? null,
    hiddenServices: ids.map((id) => ({
      id,
      // Providers missing from services.ts have no name stored, so they show by id.
      name: AU_SERVICES.find((service) => service.id === id)?.name ?? id,
    })),
    /** From the server, so it's the live deploy even in a window still running an older build. */
    deployedVersion: version,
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

  /** Merges a file from `/me/export` into the signed-in user's lists. */
  import: async ({ locals, request }) => {
    const user = requireUser(locals);
    const file = (await request.formData()).get("file");
    const imported: ImportResult =
      file instanceof File
        ? await importLists(data, user.id, await file.text())
        : { ok: false, reason: "unreadable" };
    return imported.ok ? { imported } : fail(400, { imported });
  },

  // The notification actions are posted from script: the subscription comes from the browser's
  // push manager, not a form field the user fills in.

  /** Saves this device's push subscription for the signed-in user. */
  subscribe: async ({ locals, request }) => {
    const user = requireUser(locals);
    if (!push) return fail(503, { push: "not_configured" as const });
    const form = await request.formData();
    const subscription = parseSubscription({
      endpoint: formText(form, "endpoint"),
      p256dh: formText(form, "p256dh"),
      auth: formText(form, "auth"),
    });
    if (!subscription) return fail(400, { push: "invalid_subscription" as const });
    await saveSubscription(data, user.id, subscription);
    return { push: "subscribed" as const };
  },

  unsubscribe: async ({ locals, request }) => {
    const user = requireUser(locals);
    await deleteSubscription(data, user.id, formText(await request.formData(), "endpoint") ?? "");
    return { push: "unsubscribed" as const };
  },

  /** Shows that notifications reach each of the user's devices. */
  testPush: async ({ locals }) => {
    const user = requireUser(locals);
    if (!push) return fail(503, { push: "not_configured" as const });
    const result = await sendToUser(data, push.send, user.id, {
      title: "Recommend-o",
      body: "Notifications work on this device. You'll get one when something on your To consume list starts streaming.",
      url: "/me",
    });
    return { push: "tested" as const, ...result };
  },
} satisfies Actions;

/** `value` as a path on this site, or null if it's missing or points elsewhere. */
function sameSitePath(value: FormDataEntryValue | null, url: URL): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  const target = new URL(value, url.origin);
  if (target.origin !== url.origin) return null;
  return `${target.pathname}${target.search}`;
}
