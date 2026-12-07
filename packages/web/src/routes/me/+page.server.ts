import { dev } from "$app/env";
import { error, fail } from "@sveltejs/kit";
import { data } from "#lib/server/db/index.ts";
import {
  createRecommendation,
  deleteRecommendation,
  listRecommendations,
} from "#lib/server/recommendations.ts";
import { showLookupDeps } from "#lib/server/show-lookup.ts";
import { testUser } from "#lib/server/test-user.ts";
import { lookUpShow } from "#lib/server/tmdb/lookup.ts";
import type { Actions, PageServerLoad } from "./$types";

// TODO: use the session user once sign-in exists. Until then anyone can edit @test's list, so the
// page only exists under `vite dev`.
async function currentUser() {
  if (!dev) error(404);
  return testUser(data);
}

export const load: PageServerLoad = async () => {
  const user = await currentUser();
  return { handle: user.handle, items: await listRecommendations(data, user.id) };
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
