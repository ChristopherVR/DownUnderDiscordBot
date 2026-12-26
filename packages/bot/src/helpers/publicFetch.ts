import dns from 'dns';
import http from 'http';
import https from 'https';
import { BlockList, isIP, type LookupFunction } from 'net';

const MAX_REDIRECTS = 5;
const RESPONSE_TIMEOUT_MS = 30_000;

/** Address ranges that are not on the public internet: loopback, private
 *  networks, link-local (including cloud metadata services), and reserved. */
const NON_PUBLIC = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  NON_PUBLIC.addSubnet(net, prefix, 'ipv4');
}
for (const [net, prefix] of [
  ['::', 96], // unspecified, loopback, and deprecated IPv4-compatible
  ['64:ff9b::', 96], // NAT64
  ['2002::', 16], // 6to4
  ['fc00::', 7], // unique local
  ['fe80::', 10], // link-local
  ['ff00::', 8], // multicast
] as const) {
  NON_PUBLIC.addSubnet(net, prefix, 'ipv6');
}

export class BlockedUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BlockedUrlError';
  }
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return false;
  // BlockList also applies the IPv4 rules to IPv4-mapped IPv6 addresses.
  return !NON_PUBLIC.check(address, family === 6 ? 'ipv6' : 'ipv4');
}

/** DNS lookup that fails if any resolved address is not public. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) {
      callback(err, '');
      return;
    }
    if (addresses.length === 0 || !addresses.every((a) => isPublicAddress(a.address))) {
      callback(new BlockedUrlError('URL does not resolve to a public address'), '');
      return;
    }
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
  });
};

function parsePublicUrl(raw: string | URL): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BlockedUrlError('Invalid URL');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new BlockedUrlError('Only http and https URLs are allowed');
  }
  // Literal IPs never go through DNS lookup, so they are checked here.
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) && !isPublicAddress(host)) {
    throw new BlockedUrlError('URL does not point to a public address');
  }
  return url;
}

/** Throws BlockedUrlError unless `raw` is an http(s) URL on a public host. */
export async function assertPublicUrl(raw: string): Promise<void> {
  const { hostname } = parsePublicUrl(raw);
  if (isIP(hostname.replace(/^\[|\]$/g, ''))) return;
  await new Promise<void>((resolve, reject) => {
    publicLookup(hostname, { all: true }, (err) => (err ? reject(err) : resolve()));
  });
}

/**
 * GET a client-supplied URL without letting it reach internal services. The
 * address check runs inside the connection's own DNS lookup, so a host cannot
 * pass the check and then resolve somewhere else, and every redirect hop is
 * checked the same way.
 */
export async function fetchPublicUrl(raw: string, headers: http.OutgoingHttpHeaders): Promise<http.IncomingMessage> {
  let url = parsePublicUrl(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const target = url;
    const response = await new Promise<http.IncomingMessage>((resolve, reject) => {
      const client = target.protocol === 'https:' ? https : http;
      const req = client.get(target, { headers, lookup: publicLookup }, (res) => {
        req.setTimeout(0);
        resolve(res);
      });
      req.setTimeout(RESPONSE_TIMEOUT_MS, () => req.destroy(new Error('Upstream request timed out')));
      req.on('error', reject);
    });
    const { statusCode = 0 } = response;
    if (statusCode < 300 || statusCode >= 400 || !response.headers.location) return response;
    response.destroy();
    let next: URL;
    try {
      next = new URL(response.headers.location, target);
    } catch {
      throw new BlockedUrlError('Invalid redirect URL');
    }
    url = parsePublicUrl(next);
  }
  throw new Error('Too many redirects');
}
