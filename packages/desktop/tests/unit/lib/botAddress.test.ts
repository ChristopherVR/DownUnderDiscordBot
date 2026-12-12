import { afterEach, describe, expect, it, vi } from 'vitest';
import { pagesOrigin } from '@/lib/botAddress';

describe('GitHub Pages dashboard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('uses the chosen port and selects HTTPS for remote hosts', () => {
    expect(pagesOrigin('localhost', 3001)).toBe('http://localhost:3001');
    expect(pagesOrigin('127.0.0.1', 3000)).toBe('http://127.0.0.1:3000');
    expect(pagesOrigin('music.example.org', 443)).toBe('https://music.example.org:443');
  });

  it('restores the same address for the form and REST client on refresh', async () => {
    vi.stubEnv('MODE', 'pages');
    vi.stubGlobal('window', { location: { origin: 'https://example.github.io' } });
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'du-pages-address' ? '{"host":"music.example.org","port":8443}' : null),
    });
    const { initialAddress } = await import('@/lib/botAddress');
    const { getApiBaseUrl } = await import('@/lib/api');
    expect(initialAddress).toEqual({ host: 'music.example.org', port: 8443 });
    expect(getApiBaseUrl()).toBe('https://music.example.org:8443');
  });

  it('keeps the local web build on the development proxy', async () => {
    vi.stubGlobal('window', { location: { origin: 'http://localhost:15173' } });
    const { getApiBaseUrl } = await import('@/lib/api');
    expect(getApiBaseUrl()).toBe('http://localhost:15173');
  });
});
