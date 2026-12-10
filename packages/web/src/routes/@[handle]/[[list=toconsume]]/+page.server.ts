import { error } from "@sveltejs/kit";
import { data } from "#lib/server/db/index.ts";
import { listData } from "#lib/server/live.ts";
import { viewerHiddenServices } from "#lib/server/preferences.ts";
import { getPublicList } from "#lib/server/recommendations.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params, locals, cookies }) => {
  const consumed = params.list !== "to-consume";
  const [list, hiddenServices] = await Promise.all([
    getPublicList(data, params.handle, { consumed }),
    viewerHiddenServices(data, { locals, cookies }),
  ]);
  if (!list) error(404, "No one has that handle");
  return { list, consumed, hiddenServices, ...listData(list.items) };
};
