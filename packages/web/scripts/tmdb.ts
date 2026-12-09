// Shows what a link or title resolves to via TMDB, merged with the linked page:
// `pnpm --filter web tmdb [link-or-title...]`. Needs TMDB_API_TOKEN in packages/web/.env.
// With no arguments it tries one show link per primary source, plus a few others.
import { createTmdbClient } from "../src/lib/server/tmdb/client";
import { mergeShow } from "../src/lib/server/tmdb/merge";
import { resolveShow } from "../src/lib/server/tmdb/resolve";
import { defaultUnfurlDeps } from "../src/lib/server/unfurl/fetcher";
import { unfurl } from "../src/lib/server/unfurl/unfurl";

const SAMPLES = [
  "https://www.netflix.com/title/80057281",
  "https://tv.apple.com/us/show/severance/umc.cmc.1srk2goyh2q2zdxcx605w8vtx",
  "https://www.primevideo.com/detail/0S1FYJ3LY9KTL9C7WFFAGA9F6F",
  "https://www.stan.com.au/watch/bump",
  "https://iview.abc.net.au/show/bluey",
  "https://www.hbomax.com/au/en/shows/last-of-us/93ba22b1-833e-47ba-ae94-8ee7b9eefa9a",
  "https://www.imdb.com/title/tt11280740/",
  "https://www.themoviedb.org/tv/95396-severance",
  "https://trakt.tv/shows/slow-horses",
  "https://www.justwatch.com/us/tv-show/the-bear",
  "shogun",
];

const token = process.env.TMDB_API_TOKEN;
if (!token) {
  console.error("Set TMDB_API_TOKEN (the TMDB 'API Read Access Token') in packages/web/.env");
  process.exit(1);
}

const deps = {
  tmdb: createTmdbClient({ token }),
  unfurl: (url: string) => unfurl(url, defaultUnfurlDeps),
};

for (const input of process.argv.length > 2 ? process.argv.slice(2) : SAMPLES) {
  const result = await resolveShow(input, deps);
  if (!result.ok) {
    console.log(JSON.stringify({ input, ...result }, null, 2));
    continue;
  }
  const { source, query, primarySource, candidates, page } = result;
  console.log(
    JSON.stringify(
      {
        input,
        source,
        query,
        primarySource: primarySource?.name ?? null,
        details: mergeShow(candidates[0], page, primarySource),
        otherCandidates: candidates
          .slice(1)
          .map(
            (show) =>
              `${show.name} (${show.releaseDate?.slice(0, 4) ?? "?"}) ${show.kind} #${show.tmdbId}`,
          ),
      },
      null,
      2,
    ),
  );
}
