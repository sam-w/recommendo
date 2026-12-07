import { error, fail, redirect } from "@sveltejs/kit";
import { requireUser } from "#lib/server/auth/guard.ts";
import { data } from "#lib/server/db/index.ts";
import {
  createRecommendation,
  deleteRecommendation,
  listRecommendations,
  updateNoteAndDescription,
} from "#lib/server/recommendations.ts";
import { showLookupDeps } from "#lib/server/show-lookup.ts";
import { showDetails } from "#lib/server/shows/index.ts";
import { getProfile } from "#lib/server/profiles.ts";
import { lookUpDescriptions, lookUpShow } from "#lib/server/tmdb/lookup.ts";
import { whereToWatch } from "#lib/server/watch/index.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ url, locals }) => {
  const user = requireUser(locals);
  const profile = await getProfile(data, user.id);
  if (!profile) redirect(303, "/welcome");
  const items = await listRecommendations(data, user.id);
  const editing = items.find((item) => item.id === url.searchParams.get("edit"));
  const tmdbIds = items.map((item) => item.tmdbId);
  return {
    name: user.name,
    handle: profile.handle,
    items,
    editingId: editing?.id ?? null,
    // Not awaited, so the page renders while these are fetched.
    availability: whereToWatch(tmdbIds),
    details: showDetails(tmdbIds),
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
    const result = await createRecommendation(data, user.id, {
      title: text(form, "title"),
      note: text(form, "note"),
      url: text(form, "url"),
      description: text(form, "description"),
      imageUrl: text(form, "imageUrl"),
      tmdbId: text(form, "tmdbId"),
      firstAirDate: text(form, "firstAirDate"),
    });
    if (result.ok) return { added: result.recommendation.title };
    return fail(result.reason === "duplicate" ? 409 : 400, { addFailed: result });
  },

  update: async ({ locals, request, url }) => {
    const user = requireUser(locals);
    const form = await request.formData();
    const id = text(form, "id") ?? "";
    const result = await updateNoteAndDescription(data, user.id, id, {
      note: text(form, "note"),
      description: text(form, "description"),
    });
    if (result.ok) redirect(303, `${listHref(url)}#${id}`);
    if (result.reason === "not_found") error(404);
    return fail(400, { updateFailed: result });
  },

  delete: async ({ locals, request }) => {
    const user = requireUser(locals);
    const id = text(await request.formData(), "id");
    if (!id || !(await deleteRecommendation(data, user.id, id))) error(404);
  },
} satisfies Actions;

/** `/me` with the list's sort and grouping from `url`, and nothing else. */
function listHref(url: URL): string {
  const view = new URLSearchParams();
  for (const key of ["sort", "group"]) {
    const value = url.searchParams.get(key);
    if (value) view.set(key, value);
  }
  return view.size > 0 ? `/me?${view}` : "/me";
}

function text(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
}
