import { lookup as dnsLookup } from 'node:dns';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Agent, buildConnector } from 'undici';

/** Addresses that are not on the public internet: this machine, the local network, reserved space. */
const PRIVATE = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10], // Carrier-grade NAT, also used by Tailscale.
  ['127.0.0.0', 8],
  ['169.254.0.0', 16], // Link-local, including cloud metadata services.
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  PRIVATE.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['::', 96], // Unspecified, loopback and the old IPv4-compatible form.
  ['2002::', 16], // 6to4, which can wrap a private IPv4 address.
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  PRIVATE.addSubnet(network, prefix, 'ipv6');
}

/** Whether an IP address is off the public internet. IPv4-mapped IPv6 follows the IPv4 rules. */
export function isPrivateAddress(address: string): boolean {
  const family = isIP(address);
  return family !== 0 && PRIVATE.check(address, family === 6 ? 'ipv6' : 'ipv4');
}

export class PrivateAddressError extends Error {
  constructor(host: string) {
    super(`${host} is on a private network`);
  }
}

/** dns.lookup that fails when any of the answers is private. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, options, (error, address, family) => {
    const addresses = Array.isArray(address) ? address.map((entry) => entry.address) : [address];
    if (!error && addresses.some(isPrivateAddress)) {
      return callback(new PrivateAddressError(hostname), address, family);
    }
    callback(error, address, family);
  });
};

/**
 * An HTTP agent that only connects to public addresses. The check happens as each connection
 * is made, on the address actually used, so redirects and DNS answers that change between a
 * check and the request can't get around it.
 */
export function createPublicAgent(): Agent {
  const connect = buildConnector({ lookup: publicLookup });
  return new Agent({
    connect: (options, callback) => {
      // Literal IP addresses never reach the DNS lookup.
      const host = options.hostname.replace(/^\[|\]$/g, '');
      if (isPrivateAddress(host)) return callback(new PrivateAddressError(host), null);
      connect(options, callback);
    },
  });
}
