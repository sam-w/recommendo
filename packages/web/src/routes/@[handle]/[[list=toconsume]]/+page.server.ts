import { error } from "@sveltejs/kit";
import { data } from "#lib/server/db/index.ts";
import { viewerHiddenServices } from "#lib/server/preferences.ts";
import { getPublicList } from "#lib/server/recommendations.ts";
import { showDetails } from "#lib/server/shows/index.ts";
import { whereToWatch } from "#lib/server/watch/index.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, locals, cookies }) => {
  const consumed = params.list !== "to-consume";
  const [list, hiddenServices] = await Promise.all([
    getPublicList(data, params.handle, { consumed }),
    viewerHiddenServices(data, { locals, cookies }),
  ]);
  if (!list) error(404, "No one has that handle");
  const tmdbIds = list.items.map((item) => item.tmdbId);
  // Not awaited, so the list renders while these are fetched.
  return {
    list,
    consumed,
    hiddenServices,
    availability: whereToWatch(tmdbIds),
    details: showDetails(tmdbIds),
  };
};
