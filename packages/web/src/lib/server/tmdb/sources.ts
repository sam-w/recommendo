/** Streaming services whose own pages are trusted over TMDB when details conflict. */
export type PrimarySource = { id: string; name: string };

type Rule = { source: PrimarySource; domain: string; pathPrefix?: string };

const NETFLIX = { id: "netflix", name: "Netflix" };
const APPLE_TV = { id: "apple-tv", name: "Apple TV" };
const PRIME_VIDEO = { id: "prime-video", name: "Prime Video" };
const STAN = { id: "stan", name: "Stan" };
const ABC_IVIEW = { id: "abc-iview", name: "ABC iview" };
const HBO_MAX = { id: "hbo-max", name: "HBO Max" };

// A rule matches its domain and any subdomain (play.stan.com.au, www.netflix.com, …).
const RULES: Rule[] = [
  { source: NETFLIX, domain: "netflix.com" },
  { source: APPLE_TV, domain: "tv.apple.com" },
  { source: PRIME_VIDEO, domain: "primevideo.com" },
  { source: PRIME_VIDEO, domain: "amazon.com", pathPrefix: "/gp/video/" },
  { source: PRIME_VIDEO, domain: "amazon.com.au", pathPrefix: "/gp/video/" },
  { source: STAN, domain: "stan.com.au" },
  { source: ABC_IVIEW, domain: "iview.abc.net.au" },
  { source: HBO_MAX, domain: "hbomax.com" },
  { source: HBO_MAX, domain: "max.com" },
];

export function primarySourceFor(url: URL): PrimarySource | undefined {
  return RULES.find(
    ({ domain, pathPrefix }) =>
      (url.hostname === domain || url.hostname.endsWith(`.${domain}`)) &&
      (!pathPrefix || url.pathname.startsWith(pathPrefix)),
  )?.source;
}
