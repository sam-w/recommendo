import { BlockList, isIP } from "node:net";

/** A host resolved to (or is) an address unfurl must not connect to. */
export class BlockedAddressError extends Error {
  constructor(readonly hostname: string) {
    super(`Refusing to connect to ${hostname}: not a public address`);
    this.name = "BlockedAddressError";
  }
}

export type Lookup = (hostname: string) => Promise<{ address: string; family: number }[]>;

// Special-purpose ranges (RFC 6890 and successors): loopback, private, link-local (including
// cloud metadata at 169.254.169.254), carrier-grade NAT, documentation, multicast, reserved.
const IPV4_BLOCKED: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

// Includes NAT64 and 6to4 prefixes, which can embed a private IPv4 address. IPv4-mapped
// addresses (::ffff:a.b.c.d) need no entry: BlockList checks them against the IPv4 rules.
const IPV6_BLOCKED: [string, number][] = [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
];

const blocked = new BlockList();
for (const [network, prefix] of IPV4_BLOCKED) blocked.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of IPV6_BLOCKED) blocked.addSubnet(network, prefix, "ipv6");

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return false;
  return !blocked.check(address, family === 4 ? "ipv4" : "ipv6");
}

/** True only if the host is, or resolves exclusively to, public addresses. */
export async function isPublicHost(hostname: string, lookup: Lookup): Promise<boolean> {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) !== 0) return isPublicAddress(host);
  const addresses = await lookup(host);
  return addresses.length > 0 && addresses.every(({ address }) => isPublicAddress(address));
}
