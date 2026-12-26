import { afterEach, describe, it, expect, vi } from 'vitest';
import dns from 'dns';
import http from 'http';
import type { AddressInfo } from 'net';
import { assertPublicUrl, BlockedUrlError, fetchPublicUrl, isPublicAddress } from '../../../src/helpers/publicFetch';

afterEach(() => vi.restoreAllMocks());

/** Make every hostname resolve to `address` without touching the network. */
function resolveTo(address: string) {
  vi.spyOn(dns, 'lookup').mockImplementation(((_host: string, _opts: unknown, cb: (...args: unknown[]) => void) =>
    cb(null, [{ address, family: 4 }])) as unknown as typeof dns.lookup);
}

async function startServer(handler: http.RequestListener) {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { port: (server.address() as AddressInfo).port, close: () => server.close() };
}

describe('isPublicAddress', () => {
  it.each(['8.8.8.8', '172.32.0.1', '2606:4700:4700::1111'])('allows %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.1',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    '::ffff:a9fe:a9fe',
    '64:ff9b::7f00:1',
    'fd00::1',
    'fe80::1',
    'not-an-ip',
  ])('blocks %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
});

describe('assertPublicUrl', () => {
  it.each([
    'file:///etc/passwd',
    'ftp://example.com/a',
    'not a url',
    'http://127.0.0.1/',
    'http://2130706433/',
    'http://0x7f.1/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
  ])('rejects %s', async (url) => {
    await expect(assertPublicUrl(url)).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it('rejects a hostname that resolves to a private address', async () => {
    resolveTo('192.168.0.10');
    await expect(assertPublicUrl('http://media.example/a.mp3')).rejects.toBeInstanceOf(BlockedUrlError);
  });

  it('accepts a hostname that resolves to a public address', async () => {
    resolveTo('93.184.216.34');
    await expect(assertPublicUrl('https://media.example/a.mp3')).resolves.toBeUndefined();
  });
});

describe('fetchPublicUrl', () => {
  it('never connects to a hostname that resolves to loopback', async () => {
    const onRequest = vi.fn();
    const server = await startServer((_req, res) => {
      onRequest();
      res.end('secret');
    });
    try {
      resolveTo('127.0.0.1');
      await expect(fetchPublicUrl(`http://media.example:${server.port}/`, {})).rejects.toBeInstanceOf(BlockedUrlError);
      expect(onRequest).not.toHaveBeenCalled();
    } finally {
      server.close();
    }
  });

  it('rejects a redirect to an internal address', async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data' }).end();
    });
    try {
      // Reach the test server for the first hop only, by skipping the lookup.
      const realGet = http.get.bind(http);
      const get = vi
        .spyOn(http, 'get')
        .mockImplementationOnce(((_url: URL, _opts: unknown, cb: (res: http.IncomingMessage) => void) =>
          realGet({ host: '127.0.0.1', port: server.port }, cb)) as unknown as typeof http.get);
      await expect(fetchPublicUrl('http://media.example/', {})).rejects.toBeInstanceOf(BlockedUrlError);
      expect(get).toHaveBeenCalledTimes(1);
    } finally {
      server.close();
    }
  });
});
