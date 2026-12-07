import { error } from "@sveltejs/kit";
import { data } from "#lib/server/db/index.ts";
import { getPublicList } from "#lib/server/recommendations.ts";
import { whereToWatch } from "#lib/server/watch/index.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const list = await getPublicList(data, params.handle);
  if (!list) error(404, "No one has that handle");
  // Not awaited, so the list renders while availability is fetched.
  return { list, availability: whereToWatch(list.items.map((item) => item.tmdbId)) };
};
