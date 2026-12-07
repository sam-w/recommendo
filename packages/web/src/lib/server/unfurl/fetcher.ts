import { lookup as dnsLookup, type LookupAddress, type LookupOptions } from "node:dns";
import { lookup as dnsLookupAsync } from "node:dns/promises";
import { Agent, fetch as undiciFetch } from "undici";
import { BlockedAddressError, isPublicAddress, type Lookup } from "./addresses";
import type { UnfurlDeps } from "./unfurl";

type LookupCallback = (
  error: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number,
) => void;

/**
 * Resolves like dns.lookup but fails if any address is private. Used when the socket connects,
 * so a host that resolved to a public address for unfurl's check cannot switch to a private one.
 */
function guardedLookup(hostname: string, options: LookupOptions, callback: LookupCallback): void {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, []);
    const first = addresses[0];
    if (!first || addresses.some(({ address }) => !isPublicAddress(address))) {
      return callback(new BlockedAddressError(hostname), []);
    }
    if (options.all) return callback(null, addresses);
    callback(null, first.address, first.family);
  });
}

const agent = new Agent({ connect: { lookup: guardedLookup } });

const lookupAll: Lookup = (hostname) => dnsLookupAsync(hostname, { all: true });

export const defaultUnfurlDeps: UnfurlDeps = {
  fetch: (url, init) => undiciFetch(url, { ...init, dispatcher: agent }),
  lookup: lookupAll,
};
