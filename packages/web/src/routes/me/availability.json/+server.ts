import { json } from "@sveltejs/kit";
import { availabilityReport } from "#lib/availability-watch.ts";
import { requireUser } from "#lib/server/auth/guard.ts";
import { data } from "#lib/server/db/index.ts";
import { whereToWatch } from "#lib/server/live.ts";
import { getHiddenServices } from "#lib/server/preferences.ts";
import { listRecommendations } from "#lib/server/recommendations.ts";
import type { RequestHandler } from "./$types";

/**
 * Where the signed-in user's To consume content streams, and the services they've hidden. The
 * service worker compares it with its last check to notify about content that's started streaming.
 */
export const GET: RequestHandler = async ({ locals }) => {
  const user = requireUser(locals);
  const [items, hiddenServices] = await Promise.all([
    listRecommendations(data, user.id, { consumed: false }),
    getHiddenServices(data, user.id),
  ]);
  const report = availabilityReport(items, await whereToWatch(items), hiddenServices);
  return json(report, { headers: { "cache-control": "private, no-store" } });
};
