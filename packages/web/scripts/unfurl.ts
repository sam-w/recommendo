// Prints what unfurl extracts from real pages: `pnpm --filter web unfurl [url...]`.
// With no arguments it tries a set of TV show pages from common sites.
import { defaultUnfurlDeps } from "../src/lib/server/unfurl/fetcher";
import { unfurl } from "../src/lib/server/unfurl/unfurl";

const SAMPLE_URLS = [
  "https://www.imdb.com/title/tt11280740/",
  "https://www.themoviedb.org/tv/95396-severance",
  "https://www.netflix.com/title/80057281",
  "https://www.justwatch.com/us/tv-show/severance",
  "https://www.rottentomatoes.com/tv/severance",
  "https://trakt.tv/shows/severance",
  "https://en.wikipedia.org/wiki/Severance_(TV_series)",
];

const urls = process.argv.length > 2 ? process.argv.slice(2) : SAMPLE_URLS;

for (const url of urls) {
  const started = performance.now();
  const result = await unfurl(url, defaultUnfurlDeps);
  const ms = Math.round(performance.now() - started);
  console.log(JSON.stringify({ input: url, ms, ...result }, null, 2));
}
