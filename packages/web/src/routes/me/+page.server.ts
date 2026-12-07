import { dev } from "$app/env";
import { error, fail, redirect } from "@sveltejs/kit";
import { data } from "#lib/server/db/index.ts";
import {
  createRecommendation,
  deleteRecommendation,
  listRecommendations,
  updateNoteAndDescription,
} from "#lib/server/recommendations.ts";
import { showLookupDeps } from "#lib/server/show-lookup.ts";
import { testUser } from "#lib/server/test-user.ts";
import { lookUpDescriptions, lookUpShow } from "#lib/server/tmdb/lookup.ts";
import { whereToWatch } from "#lib/server/watch/index.ts";
import type { Actions, PageServerLoad } from "./$types";

// TODO: use the session user once sign-in exists. Until then anyone can edit @test's list, so the
// page only exists under `vite dev`.
async function currentUser() {
  if (!dev) error(404);
  return testUser(data);
}

export const load: PageServerLoad = async ({ url }) => {
  const user = await currentUser();
  const items = await listRecommendations(data, user.id);
  const editing = items.find((item) => item.id === url.searchParams.get("edit"));
  return {
    handle: user.handle,
    items,
    editingId: editing?.id ?? null,
    // Not awaited, so the page renders while availability and descriptions are fetched.
    availability: whereToWatch(items.map((item) => item.tmdbId)),
    descriptions: editing
      ? showLookupDeps
        ? lookUpDescriptions(editing, showLookupDeps)
        : Promise.resolve({ ok: false, error: "tmdb_not_configured" } as const)
      : null,
  };
};

export const actions = {
  find: async ({ request }) => {
    await currentUser();
    const input = text(await request.formData(), "show") ?? "";
    if (!showLookupDeps) return fail(503, { input, error: "tmdb_not_configured" as const });
    const lookup = await lookUpShow(input, showLookupDeps);
    if (!lookup.ok) return fail(400, { input, error: lookup.error });
    return { input, lookup };
  },

  add: async ({ request }) => {
    const user = await currentUser();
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

  update: async ({ request }) => {
    const user = await currentUser();
    const form = await request.formData();
    const id = text(form, "id") ?? "";
    const result = await updateNoteAndDescription(data, user.id, id, {
      note: text(form, "note"),
      description: text(form, "description"),
    });
    if (result.ok) redirect(303, `/me#${id}`);
    if (result.reason === "not_found") error(404);
    return fail(400, { updateFailed: result });
  },

  delete: async ({ request }) => {
    const user = await currentUser();
    const id = text(await request.formData(), "id");
    if (!id || !(await deleteRecommendation(data, user.id, id))) error(404);
  },
} satisfies Actions;

function text(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" ? value : undefined;
}
