import type { TrackPlatform } from '../types/index';

const PLATFORM_HOSTS: ReadonlyArray<readonly [host: string, platform: TrackPlatform]> = [
  ['youtube.com', 'youtube'],
  ['youtu.be', 'youtube'],
  ['spotify.com', 'spotify'],
  ['soundcloud.com', 'soundcloud'],
  ['music.apple.com', 'applemusic'],
];

/**
 * Identify the streaming platform an http(s) URL belongs to, or undefined if it is
 * not one we know. Compares the parsed hostname (exact or subdomain) rather
 * than searching the string, so `https://evil.example/?youtube.com` and
 * `https://youtube.com.evil.example/` are not mistaken for YouTube.
 */
export function detectPlatformFromUrl(url: string | null | undefined): TrackPlatform | undefined {
  if (!url) return undefined;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
  const match = PLATFORM_HOSTS.find(([host]) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`));
  return match?.[1];
}
