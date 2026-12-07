/**
 * Australian streaming services. Each lists every TMDB provider id (ad tiers, kids profiles and
 * Amazon/Apple TV channels) and every Movie of the Night id (services and add-ons) that stands for
 * it, so they show as one service. `pnpm --filter web where --services` lists providers missing here.
 */
export type Service = {
  id: string;
  name: string;
  /** TMDB's logo for the service itself (not a channel of it), from its watch provider list. */
  logoPath: string;
  tmdbProviderIds: number[];
  motnIds: string[];
};

// MotN add-on ids: `<name>au` are Prime Video Channels, `tvs.sbd.<n>` are Apple TV channels.
// Ids that match `tmdb/sources.ts` are reused: netflix, apple-tv, prime-video, stan, abc-iview, hbo-max.
export const AU_SERVICES: Service[] = [
  {
    id: "netflix",
    name: "Netflix",
    logoPath: "/rK1KljqmbvO9HQa1PBFLILWah72.png",
    tmdbProviderIds: [8, 175, 1796],
    motnIds: ["netflix"],
  },
  {
    id: "prime-video",
    name: "Prime Video",
    logoPath: "/gMZdpavHmxFNnLpMHwVxfqeux2g.png",
    tmdbProviderIds: [119, 2100],
    motnIds: ["prime"],
  },
  {
    id: "stan",
    name: "Stan",
    logoPath: "/6dOWQKIRIxDmX5FD4g5dPsHxFn3.png",
    tmdbProviderIds: [21],
    motnIds: ["stan"],
  },
  {
    id: "binge",
    name: "Binge",
    logoPath: "/1Hzele1xJnA7xfQyWKNQnTnWAio.png",
    tmdbProviderIds: [385, 2804],
    motnIds: ["binge", "bingeau"],
  },
  {
    id: "disney-plus",
    name: "Disney+",
    logoPath: "/5eZ872CghnHFLB1j8grszbrx0dx.png",
    tmdbProviderIds: [337],
    motnIds: ["disney"],
  },
  {
    id: "apple-tv",
    name: "Apple TV",
    logoPath: "/v9SnyvYt0U3KGgBH3Sbh3z4yODe.png",
    tmdbProviderIds: [350, 2243],
    motnIds: ["apple", "appletvau"],
  },
  {
    id: "paramount-plus",
    name: "Paramount+",
    logoPath: "/pkx3klJlwW5JdtaulvDx6hDNtch.png",
    tmdbProviderIds: [531, 582, 1853, 2303, 2304],
    motnIds: ["paramount", "paramountplusau", "tvs.sbd.1000439"],
  },
  {
    id: "hbo-max",
    name: "HBO Max",
    logoPath: "/skypuy7SXuugIQeYg0IglmzoKaS.png",
    tmdbProviderIds: [1825, 1899],
    motnIds: ["hbo", "maxau"],
  },
  {
    id: "foxtel-now",
    name: "Foxtel Now",
    logoPath: "/qRZkZY5kgqXaLr4QFp7ON0wG5rB.png",
    tmdbProviderIds: [134],
    motnIds: [],
  },
  {
    id: "abc-iview",
    name: "ABC iview",
    logoPath: "/wy6HfNZHCKX2q9gTGk0Rgutd0VA.png",
    tmdbProviderIds: [135],
    motnIds: ["abciview"],
  },
  {
    id: "sbs-on-demand",
    name: "SBS On Demand",
    logoPath: "/o337eBcyEUYm1kcFkgkaOLLjnEz.png",
    tmdbProviderIds: [132],
    motnIds: ["sbsondemand"],
  },
  {
    id: "7plus",
    name: "7plus",
    logoPath: "/nhp23IYeFqZm4J2ZseUzSPuZ1UM.png",
    tmdbProviderIds: [246],
    motnIds: ["sevenplus"],
  },
  {
    id: "9now",
    name: "9Now",
    logoPath: "/vI485YpeCXQTapVyG1nKihS0Uzp.png",
    tmdbProviderIds: [378],
    motnIds: ["ninenow"],
  },
  {
    id: "10",
    name: "10",
    logoPath: "/t0Rghe8mHePFrWfEnGVYiWlu6YF.png",
    tmdbProviderIds: [82],
    motnIds: ["ten"],
  },
  {
    id: "tubi",
    name: "Tubi",
    logoPath: "/9dEuvA8wg5TSeFBZlPxSVxFdimJ.png",
    tmdbProviderIds: [73],
    motnIds: ["tubi"],
  },
  {
    id: "plex",
    name: "Plex",
    logoPath: "/blAEhvx3XX8sV0fFVFk88FFjubs.png",
    tmdbProviderIds: [538],
    motnIds: ["plex"],
  },
  {
    id: "britbox",
    name: "BritBox",
    logoPath: "/eZeWGG6DDIi4Kmu1z9RfTeZtqZX.png",
    tmdbProviderIds: [151, 197, 1852],
    motnIds: ["britbox", "britboxau", "tvs.sbd.1000294"],
  },
  {
    id: "acorn-tv",
    name: "Acorn TV",
    logoPath: "/3aWmgZsNAqdOt8ClxIFT4pnmHrM.png",
    tmdbProviderIds: [87, 196, 2034],
    motnIds: ["acorntv", "acorntvau", "tvs.sbd.1000212"],
  },
  {
    id: "shudder",
    name: "Shudder",
    logoPath: "/58O6yqUFM6qoOiBNAddJs7xNKc.png",
    tmdbProviderIds: [99, 204, 2049],
    motnIds: ["shudder", "shudderau", "tvs.sbd.1000206"],
  },
  {
    id: "hayu",
    name: "Hayu",
    logoPath: "/rQt1hWSiUthS3vDuIEO9NiJa3nN.png",
    tmdbProviderIds: [223, 296],
    motnIds: ["hayu", "hayuau"],
  },
  {
    id: "mubi",
    name: "MUBI",
    logoPath: "/k7iSlvgWzZuO4zU5PcBjhABMuia.png",
    tmdbProviderIds: [11, 201],
    motnIds: ["mubi", "mubiau", "tvs.sbd.1000249"],
  },
  {
    id: "amc-plus",
    name: "AMC+",
    logoPath: "/wsCUflcmL4dCkzBUaGP8cj1cTkh.png",
    tmdbProviderIds: [526, 528, 1854],
    motnIds: ["amc", "amcplusau", "tvs.sbd.1000383"],
  },
  {
    id: "docplay",
    name: "DocPlay",
    logoPath: "/d26dDNFfxh5vgt6Pqpe9l62rVnj.png",
    tmdbProviderIds: [357, 2168],
    motnIds: ["docplayau"],
  },
  {
    id: "crunchyroll",
    name: "Crunchyroll",
    logoPath: "/uFL3c4Cq8M6WoLymlC5Y8bmGytV.png",
    tmdbProviderIds: [283, 1968],
    motnIds: ["crunchyroll", "crunchyrollau", "tvs.sbd.1000631"],
  },
  {
    id: "curiosity-stream",
    name: "Curiosity Stream",
    logoPath: "/oPrhlrmvdq8QDWVXgHLAZz8B2Of.png",
    tmdbProviderIds: [190, 603],
    motnIds: ["curiosity", "curiositystreamau", "tvs.sbd.1000227"],
  },
  {
    id: "hoopla",
    name: "Hoopla",
    logoPath: "/gtjNBzAoGgUtYzt0UKXmwG34WWL.png",
    tmdbProviderIds: [212],
    motnIds: ["hoopla"],
  },
];

const byTmdbProviderId = new Map(
  AU_SERVICES.flatMap((service) => service.tmdbProviderIds.map((id) => [id, service] as const)),
);

export function serviceForTmdbProvider(providerId: number): Service | undefined {
  return byTmdbProviderId.get(providerId);
}
