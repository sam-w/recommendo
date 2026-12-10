import { error, json } from "@sveltejs/kit";
import { isContentKind } from "#lib/content.ts";
import { requireUser } from "#lib/server/auth/guard.ts";
import { contentLookupDeps } from "#lib/server/live.ts";
import { lookUpTmdbDescription } from "#lib/server/tmdb/lookup.ts";
import type { RequestHandler } from "./$types";

/** TMDB's current description of `?kind=&tmdbId=`, for the edit form's Copy TMDB button. */
export const GET: RequestHandler = async ({ locals, url }) => {
  requireUser(locals);
  const kind = url.searchParams.get("kind");
  const tmdbId = Number(url.searchParams.get("tmdbId"));
  if (!isContentKind(kind) || !Number.isInteger(tmdbId) || tmdbId <= 0) error(400);
  if (!contentLookupDeps) return json({ ok: false, error: "tmdb_not_configured" }, { status: 503 });
  const lookup = await lookUpTmdbDescription(kind, tmdbId, contentLookupDeps.tmdb);
  return json(lookup, { status: lookup.ok ? 200 : 502 });
};
