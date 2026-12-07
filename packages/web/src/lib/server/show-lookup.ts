import { TMDB_API_TOKEN } from "$app/env/private";
import { createTmdbClient } from "./tmdb/client";
import type { ResolveDeps } from "./tmdb/resolve";
import { defaultUnfurlDeps } from "./unfurl/fetcher";
import { unfurl } from "./unfurl/unfurl";

/** Live TMDB and unfurl clients, or undefined when TMDB_API_TOKEN is not set. */
export const showLookupDeps: ResolveDeps | undefined = TMDB_API_TOKEN
  ? {
      tmdb: createTmdbClient({ token: TMDB_API_TOKEN }),
      unfurl: (url) => unfurl(url, defaultUnfurlDeps),
    }
  : undefined;
