import { error, fail, redirect } from "@sveltejs/kit";
import { listHref } from "#lib/list-view.ts";
import { requireUser } from "#lib/server/auth/guard.ts";
import { data } from "#lib/server/db/index.ts";
import {
  createRecommendation,
  deleteRecommendation,
  listGodTier,
  listRecommendations,
  setConsumed,
  setRating,
  updateNoteAndDescription,
  type SaveResult,
} from "#lib/server/recommendations.ts";
import { showLookupDeps } from "#lib/server/show-lookup.ts";
import { showDetails } from "#lib/server/shows/index.ts";
import { viewerHiddenServices } from "#lib/server/preferences.ts";
import { getProfile } from "#lib/server/profiles.ts";
import { lookUpDescriptions, lookUpShow } from "#lib/server/tmdb/lookup.ts";
import { whereToWatch } from "#lib/server/watch/index.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, url, locals, cookies }) => {
  const user = requireUser(locals);
  const consumed = params.list === "recommended";
  const [profile, items, hiddenServices, godTier] = await Promise.all([
    getProfile(data, user.id),
    listRecommendations(data, user.id, { consumed }),
    viewerHiddenServices(data, { locals, cookies }),
    listGodTier(data, user.id),
  ]);
  if (!profile) redirect(303, "/welcome");
  const editing = items.find((item) => item.id === url.searchParams.get("edit"));
  return {
    name: user.name,
    handle: profile.handle,
    consumed,
    items,
    hiddenServices,
    godTier,
    editingId: editing?.id ?? null,
    // Not awaited, so the page renders while these are fetched.
    availability: whereToWatch(items),
    details: showDetails(items),
    descriptions: editing
      ? showLookupDeps
        ? lookUpDescriptions(editing, showLookupDeps)
        : Promise.resolve({ ok: false, error: "tmdb_not_configured" } as const)
      : null,
  };
};

export const actions = {
  find: async ({ locals, request }) => {
    requireUser(locals);
    const input = text(await request.formData(), "show") ?? "";
    if (!showLookupDeps) return fail(503, { input, error: "tmdb_not_configured" as const });
    const lookup = await lookUpShow(input, showLookupDeps);
    if (!lookup.ok) return fail(400, { input, error: lookup.error });
    return { input, lookup };
  },

  add: async ({ locals, request }) => {
    const user = requireUser(locals);
    const form = await request.formData();
    // A checkbox: "on" when ticked, missing otherwise.
    const consumed = text(form, "consumed") === "on";
    const result = await createRecommendation(
      data,
      user.id,
      {
        title: text(form, "title"),
        note: text(form, "note"),
        url: text(form, "url"),
        description: text(form, "description"),
        imageUrl: text(form, "imageUrl"),
        kind: text(form, "kind"),
        tmdbId: text(form, "tmdbId"),
        releaseDate: text(form, "releaseDate"),
      },
      { consumed, ...ratingChoice(form) },
    );
    if (result.ok) {
      const { title, kind } = result.recommendation;
      return { added: title, consumed, kind };
    }
    return fail(failureStatus(result), { addFailed: result });
  },

  update: async ({ locals, request, url }) => {
    const user = requireUser(locals);
    const form = await request.formData();
    const id = text(form, "id") ?? "";
    const result = await updateNoteAndDescription(data, user.id, id, {
      note: text(form, "note"),
      description: text(form, "description"),
    });
    // The form posts the page's query along, so the list comes back as it was.
    if (result.ok) redirect(303, `${listHref(url, { edit: null })}#${id}`);
    if (result.reason === "not_found") error(404);
    return fail(400, { updateFailed: result });
  },

  /** Moves an item to Recommended (`consumed=true`), with a rating if chosen, or back to To consume. */
  consumed: async ({ locals, request }) => {
    const user = requireUser(locals);
    const form = await request.formData();
    const id = text(form, "id") ?? "";
    const consumed = text(form, "consumed") === "true";
    const result = await setConsumed(data, user.id, id, consumed, ratingChoice(form));
    if (result.ok) return { moved: id };
    if (result.reason === "not_found") error(404);
    return fail(failureStatus(result), { moveFailed: { id, failed: result } });
  },

  /** Rates an item on Recommended, or clears its rating. */
  rate: async ({ locals, request }) => {
    const user = requireUser(locals);
    const form = await request.formData();
    const id = text(form, "id") ?? "";
    const result = await setRating(data, user.id, id, ratingChoice(form));
    if (result.ok) return { rated: id };
    if (result.reason === "not_found") error(404);
    return fail(failureStatus(result), { rateFailed: { id, failed: result } });
  },

  delete: async ({ locals, request }) => {
    const user = requireUser(locals);
    const id = text(await request.formData(), "id");
    if (!id || !(await deleteRecommendation(data, user.id, id))) error(404);
  },
} satisfies Actions;

/** The rating picker's fields: `rating`, and `demote` when God-tier is full. */
function ratingChoice(form: FormData) {
  return { rating: text(form, "rating"), demoteId: text(form, "demote") };
}

/** Conflicts with what's already on the list are 409s; the rest are the form's fault. */
function failureStatus(result: Extract<SaveResult, { ok: false }>): number {
  return result.reason === "duplicate" || result.reason === "god_tier_full" ? 409 : 400;
}

function text(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
}
