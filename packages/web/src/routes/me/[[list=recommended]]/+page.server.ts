import { error, fail, redirect } from "@sveltejs/kit";
import { listHref } from "#lib/list-view.ts";
import { requireUser } from "#lib/server/auth/guard.ts";
import { data } from "#lib/server/db/index.ts";
import { formText } from "#lib/server/forms.ts";
import {
  createRecommendation,
  deleteRecommendation,
  listGodTier,
  listRecommendations,
  setConsumed,
  setRating,
  updateNoteAndDescription,
  type Recommendation,
  type SaveFailure,
} from "#lib/server/recommendations.ts";
import { listData, contentLookupDeps } from "#lib/server/live.ts";
import { viewerHiddenServices } from "#lib/server/preferences.ts";
import { getProfile } from "#lib/server/profiles.ts";
import { lookUpDescriptions, lookUpContent } from "#lib/server/tmdb/lookup.ts";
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
    ...listData(items),
    descriptions: editing ? descriptionsFor(editing) : null,
  };
};

/** The descriptions the edit form offers, not awaited. */
function descriptionsFor(item: Recommendation) {
  if (!contentLookupDeps)
    return Promise.resolve({ ok: false, error: "tmdb_not_configured" } as const);
  return lookUpDescriptions(item, contentLookupDeps);
}

export const actions = {
  find: async ({ locals, request }) => {
    requireUser(locals);
    const input = formText(await request.formData(), "query") ?? "";
    if (!contentLookupDeps) return fail(503, { input, error: "tmdb_not_configured" as const });
    const lookup = await lookUpContent(input, contentLookupDeps);
    if (!lookup.ok) return fail(400, { input, error: lookup.error });
    return { input, lookup };
  },

  add: async ({ locals, request }) => {
    const user = requireUser(locals);
    const form = await request.formData();
    // A checkbox: "on" when ticked, missing otherwise.
    const consumed = formText(form, "consumed") === "on";
    const result = await createRecommendation(
      data,
      user.id,
      {
        title: formText(form, "title"),
        note: formText(form, "note"),
        url: formText(form, "url"),
        description: formText(form, "description"),
        imageUrl: formText(form, "imageUrl"),
        kind: formText(form, "kind"),
        tmdbId: formText(form, "tmdbId"),
        releaseDate: formText(form, "releaseDate"),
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
    const id = formText(form, "id") ?? "";
    const result = await updateNoteAndDescription(data, user.id, id, {
      note: formText(form, "note"),
      description: formText(form, "description"),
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
    const id = formText(form, "id") ?? "";
    const consumed = formText(form, "consumed") === "true";
    const result = await setConsumed(data, user.id, id, consumed, ratingChoice(form));
    if (result.ok) return { moved: id };
    if (result.reason === "not_found") error(404);
    return fail(failureStatus(result), { moveFailed: { id, failed: result } });
  },

  /** Rates an item on Recommended, or clears its rating. */
  rate: async ({ locals, request }) => {
    const user = requireUser(locals);
    const form = await request.formData();
    const id = formText(form, "id") ?? "";
    const result = await setRating(data, user.id, id, ratingChoice(form));
    if (result.ok) return { rated: id };
    if (result.reason === "not_found") error(404);
    return fail(failureStatus(result), { rateFailed: { id, failed: result } });
  },

  delete: async ({ locals, request }) => {
    const user = requireUser(locals);
    const id = formText(await request.formData(), "id");
    if (!id || !(await deleteRecommendation(data, user.id, id))) error(404);
  },
} satisfies Actions;

/** The rating picker's fields: `rating`, and `demote` when God-tier is full. */
function ratingChoice(form: FormData) {
  return { rating: formText(form, "rating"), demoteId: formText(form, "demote") };
}

/** Conflicts with what's already on the list are 409s; the rest are the form's fault. */
function failureStatus(result: SaveFailure): number {
  return result.reason === "duplicate" || result.reason === "god_tier_full" ? 409 : 400;
}
