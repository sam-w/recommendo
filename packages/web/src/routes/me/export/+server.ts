import { json } from "@sveltejs/kit";
import { requireUser } from "#lib/server/auth/guard.ts";
import { data } from "#lib/server/db/index.ts";
import { exportLists } from "#lib/server/list-transfer.ts";
import type { RequestHandler } from "./$types";

/** Downloads both of the signed-in user's lists, for importing on `/me` in another environment. */
export const GET: RequestHandler = async ({ locals, url }) => {
  const user = requireUser(locals);
  const body = await exportLists(data, user.id);
  // The host tells apart files exported from different environments.
  const filename = `recommendo-${url.hostname}-${body.exportedAt.slice(0, 10)}.json`;
  return json(body, {
    headers: {
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "private, no-store",
    },
  });
};
