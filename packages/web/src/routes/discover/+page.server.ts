import { data } from "#lib/server/db/index.ts";
import { listDiscoverable } from "#lib/server/discover.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => ({ people: await listDiscoverable(data) });
