// Shows where titles stream in Australia, from TMDB (JustWatch) and Movie of the Night:
// `pnpm --filter web where [title|tmdbId...]`, where an id is a TV series'. Needs TMDB_API_TOKEN,
// and MOTN_API_KEY for deep links, in packages/web/.env. Each run asks MotN once per title (free
// plan: 1,000 requests a month).
//
// `pnpm --filter web where --services` lists live Australian providers from both APIs that
// src/lib/server/watch/services.ts doesn't map yet.
import { contentKey } from "../src/lib/content";
import { openCacheDb } from "../src/lib/server/cache/client";
import { createTmdbClient } from "../src/lib/server/tmdb/client";
import { getAvailability } from "../src/lib/server/watch/availability";
import { createMotnClient } from "../src/lib/server/watch/motn";
import { AU_SERVICES } from "../src/lib/server/watch/services";

const token = process.env.TMDB_API_TOKEN;
const motnKey = process.env.MOTN_API_KEY || undefined;
if (!token) {
  console.error("Set TMDB_API_TOKEN (the TMDB 'API Read Access Token') in packages/web/.env");
  process.exit(1);
}

const args = process.argv.slice(2);
if (args.includes("--services")) {
  await listUnmappedServices(token, motnKey);
} else {
  await showAvailability(token, motnKey, args.length > 0 ? args : ["Chernobyl", "Final Space"]);
}

async function showAvailability(
  tmdbToken: string,
  motnApiKey: string | undefined,
  inputs: string[],
) {
  const tmdb = createTmdbClient({ token: tmdbToken });
  const motn = motnApiKey ? createMotnClient({ apiKey: motnApiKey }) : undefined;
  if (!motn) console.log("MOTN_API_KEY is not set: no deep links.\n");

  for (const input of inputs) {
    const match = /^\d+$/.test(input)
      ? await tmdb.getContent("tv", Number(input))
      : (await tmdb.search(input))[0];
    if (!match) {
      console.log(`${input}: not found on TMDB\n`);
      continue;
    }
    // A fresh in-memory cache, so everything is fetched live.
    const deps = { cache: await openCacheDb(":memory:"), now: () => new Date(), tmdb, motn };
    const availability = await getAvailability(deps, [match]);
    console.log(
      JSON.stringify(
        {
          title: `${match.name} (${match.releaseDate?.slice(0, 4) ?? "?"}) ${match.kind} #${match.tmdbId}`,
          tmdbOffers: (await tmdb.getWatchProviders(match.kind, match.tmdbId, "AU"))?.offers.map(
            (offer) => `${offer.type}: ${offer.name} #${offer.providerId}`,
          ),
          availability: availability[contentKey(match.kind, match.tmdbId)],
        },
        null,
        2,
      ),
    );
  }
}

async function listUnmappedServices(tmdbToken: string, motnApiKey: string | undefined) {
  const mappedTmdb = new Set(AU_SERVICES.flatMap((service) => service.tmdbProviderIds));
  const tmdbResponse = await fetch(
    "https://api.themoviedb.org/3/watch/providers/tv?watch_region=AU",
    { headers: { authorization: `Bearer ${tmdbToken}` } },
  );
  const tmdbBody: {
    results: { provider_id: number; provider_name: string; display_priority: number }[];
  } = await tmdbResponse.json();
  console.log("TMDB providers in AU not in services.ts (by display priority):");
  for (const provider of tmdbBody.results.toSorted(
    (a, b) => a.display_priority - b.display_priority,
  )) {
    if (!mappedTmdb.has(provider.provider_id)) {
      console.log(`  ${provider.provider_id} ${provider.provider_name}`);
    }
  }

  const liveTmdb = new Set(tmdbBody.results.map((provider) => provider.provider_id));
  console.log("\nTMDB provider ids in services.ts that TMDB does not list in AU:");
  for (const id of mappedTmdb) if (!liveTmdb.has(id)) console.log(`  ${id}`);

  if (!motnApiKey) {
    console.log("\nMOTN_API_KEY is not set: skipping Movie of the Night.");
    return;
  }
  const mappedMotn = new Set(AU_SERVICES.flatMap((service) => service.motnIds));
  const motnResponse = await fetch("https://api.movieofthenight.com/v4/countries/au", {
    headers: { "x-api-key": motnApiKey },
  });
  const motnBody: {
    services: { id: string; name: string; addons?: { id: string; name: string }[] }[];
  } = await motnResponse.json();
  console.log("\nMovie of the Night services and add-ons in AU not in services.ts:");
  for (const service of motnBody.services) {
    if (!mappedMotn.has(service.id)) console.log(`  ${service.id} (${service.name})`);
    for (const addon of service.addons ?? []) {
      if (!mappedMotn.has(addon.id))
        console.log(`  ${addon.id} (${addon.name}, add-on on ${service.id})`);
    }
  }
  const liveMotn = new Set(
    motnBody.services.flatMap((service) => [
      service.id,
      ...(service.addons ?? []).map((a) => a.id),
    ]),
  );
  console.log("\nMovie of the Night ids in services.ts that MotN does not list in AU:");
  for (const id of mappedMotn) if (!liveMotn.has(id)) console.log(`  ${id}`);
}
