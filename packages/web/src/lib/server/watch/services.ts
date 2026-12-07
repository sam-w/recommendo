/**
 * Australian streaming services. Each lists every TMDB provider id (ad tiers, kids profiles and
 * Amazon/Apple TV channels) and every Movie of the Night id (services and add-ons) that stands for
 * it, so they show as one service. `pnpm --filter web where --services` lists providers missing here.
 */
export type Service = { id: string; name: string; tmdbProviderIds: number[]; motnIds: string[] };

// MotN add-on ids: `<name>au` are Prime Video Channels, `tvs.sbd.<n>` are Apple TV channels.
// Ids that match `tmdb/sources.ts` are reused: netflix, apple-tv, prime-video, stan, abc-iview, hbo-max.
export const AU_SERVICES: Service[] = [
  { id: "netflix", name: "Netflix", tmdbProviderIds: [8, 175, 1796], motnIds: ["netflix"] },
  { id: "prime-video", name: "Prime Video", tmdbProviderIds: [119, 2100], motnIds: ["prime"] },
  { id: "stan", name: "Stan", tmdbProviderIds: [21], motnIds: ["stan"] },
  { id: "binge", name: "Binge", tmdbProviderIds: [385, 2804], motnIds: ["binge", "bingeau"] },
  { id: "disney-plus", name: "Disney+", tmdbProviderIds: [337], motnIds: ["disney"] },
  {
    id: "apple-tv",
    name: "Apple TV",
    tmdbProviderIds: [350, 2243],
    motnIds: ["apple", "appletvau"],
  },
  {
    id: "paramount-plus",
    name: "Paramount+",
    tmdbProviderIds: [531, 582, 1853, 2303, 2304],
    motnIds: ["paramount", "paramountplusau", "tvs.sbd.1000439"],
  },
  { id: "hbo-max", name: "HBO Max", tmdbProviderIds: [1825, 1899], motnIds: ["hbo", "maxau"] },
  { id: "foxtel-now", name: "Foxtel Now", tmdbProviderIds: [134], motnIds: [] },
  { id: "abc-iview", name: "ABC iview", tmdbProviderIds: [135], motnIds: ["abciview"] },
  { id: "sbs-on-demand", name: "SBS On Demand", tmdbProviderIds: [132], motnIds: ["sbsondemand"] },
  { id: "7plus", name: "7plus", tmdbProviderIds: [246], motnIds: ["sevenplus"] },
  { id: "9now", name: "9Now", tmdbProviderIds: [378], motnIds: ["ninenow"] },
  { id: "10", name: "10", tmdbProviderIds: [82], motnIds: ["ten"] },
  { id: "tubi", name: "Tubi", tmdbProviderIds: [73], motnIds: ["tubi"] },
  { id: "plex", name: "Plex", tmdbProviderIds: [538], motnIds: ["plex"] },
  {
    id: "britbox",
    name: "BritBox",
    tmdbProviderIds: [151, 197, 1852],
    motnIds: ["britbox", "britboxau", "tvs.sbd.1000294"],
  },
  {
    id: "acorn-tv",
    name: "Acorn TV",
    tmdbProviderIds: [87, 196, 2034],
    motnIds: ["acorntv", "acorntvau", "tvs.sbd.1000212"],
  },
  {
    id: "shudder",
    name: "Shudder",
    tmdbProviderIds: [99, 204, 2049],
    motnIds: ["shudder", "shudderau", "tvs.sbd.1000206"],
  },
  { id: "hayu", name: "Hayu", tmdbProviderIds: [223, 296], motnIds: ["hayu", "hayuau"] },
  {
    id: "mubi",
    name: "MUBI",
    tmdbProviderIds: [11, 201],
    motnIds: ["mubi", "mubiau", "tvs.sbd.1000249"],
  },
  {
    id: "amc-plus",
    name: "AMC+",
    tmdbProviderIds: [526, 528, 1854],
    motnIds: ["amc", "amcplusau", "tvs.sbd.1000383"],
  },
  { id: "docplay", name: "DocPlay", tmdbProviderIds: [357, 2168], motnIds: ["docplayau"] },
  {
    id: "crunchyroll",
    name: "Crunchyroll",
    tmdbProviderIds: [283, 1968],
    motnIds: ["crunchyroll", "crunchyrollau", "tvs.sbd.1000631"],
  },
  {
    id: "curiosity-stream",
    name: "Curiosity Stream",
    tmdbProviderIds: [190, 603],
    motnIds: ["curiosity", "curiositystreamau", "tvs.sbd.1000227"],
  },
  { id: "hoopla", name: "Hoopla", tmdbProviderIds: [212], motnIds: ["hoopla"] },
];

const byTmdbProviderId = new Map(
  AU_SERVICES.flatMap((service) => service.tmdbProviderIds.map((id) => [id, service] as const)),
);

export function serviceForTmdbProvider(providerId: number): Service | undefined {
  return byTmdbProviderId.get(providerId);
}
