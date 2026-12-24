import { LookupAddress } from 'dns';
import { BlockList, isIP, LookupFunction } from 'net';

/** A URL the server must not call. The message is safe to show the user. */
export class UnsafeUrlError extends Error {}

export type ResolveHost = (hostname: string) => Promise<LookupAddress[]>;

// Private, loopback, link-local (incl. cloud metadata) and reserved ranges.
const blockedV4 = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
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
  blockedV4.addSubnet(network, prefix, 'ipv4');
}
blockedV4.addAddress('168.63.129.16', 'ipv4'); // Azure metadata

// For IPv6, allow global unicast only, minus ranges that can wrap an IPv4
// address or are reserved.
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const blockedV6 = new BlockList();
blockedV6.addSubnet('2001::', 32, 'ipv6'); // Teredo
blockedV6.addSubnet('2001:db8::', 32, 'ipv6'); // documentation
blockedV6.addSubnet('2002::', 16, 'ipv6'); // 6to4

export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !blockedV4.check(address, 'ipv4');
    case 6:
      return (
        globalV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6')
      );
    default:
      return false;
  }
}

const PRIVATE_HOST = 'The base URL must point to a public address';

/** Resolves a host, refusing it if any of its addresses isn't public. */
async function resolvePublic(
  hostname: string,
  resolve: ResolveHost,
): Promise<LookupAddress[]> {
  const family = isIP(hostname);
  const addresses = family
    ? [{ address: hostname, family }]
    : await resolve(hostname);

  if (
    addresses.length === 0 ||
    !addresses.every(({ address }) => isPublicAddress(address))
  ) {
    throw new UnsafeUrlError(PRIVATE_HOST);
  }
  return addresses;
}

/**
 * Checks a provider URL before it's called: https, no credentials, query or
 * fragment, and a public address. DNS failures are rethrown as they are.
 */
export async function assertSafeUrl(
  value: string,
  resolve: ResolveHost,
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new UnsafeUrlError('The base URL is not a valid URL');
  }

  if (url.protocol !== 'https:') {
    throw new UnsafeUrlError('The base URL must use https');
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new UnsafeUrlError(
      'The base URL must not contain a username, password, query or fragment',
    );
  }

  await resolvePublic(url.hostname.replace(/^\[|\]$/g, ''), resolve);
  return url;
}

/**
 * A `lookup` for sockets, so the address that was checked is the one connected
 * to, even if DNS changes its answer in between (DNS rebinding).
 */
export function publicOnlyLookup(resolve: ResolveHost): LookupFunction {
  return (hostname, options, callback) => {
    resolvePublic(hostname, resolve).then(
      (addresses) => {
        if (options.all) callback(null, addresses);
        else callback(null, addresses[0].address, addresses[0].family);
      },
      (error: NodeJS.ErrnoException) => callback(error, ''),
    );
  };
}
