import { describe, it, expect } from 'vitest';
import { detectPlatformFromUrl } from '../../../src/utils/platform';

describe('detectPlatformFromUrl', () => {
  it.each([
    ['https://www.youtube.com/watch?v=abc', 'youtube'],
    ['https://music.youtube.com/watch?v=abc', 'youtube'],
    ['https://YOUTU.BE/abc', 'youtube'],
    ['https://open.spotify.com/track/abc', 'spotify'],
    ['http://soundcloud.com/a/b', 'soundcloud'],
    ['https://music.apple.com/us/album/a/1', 'applemusic'],
  ])('recognizes %s', (url, platform) => {
    expect(detectPlatformFromUrl(url)).toBe(platform);
  });

  it.each([
    'https://evil.example/?u=youtube.com',
    'https://youtube.com.evil.example/',
    'https://notyoutube.com/',
    'https://youtube.com@evil.example/',
    '--exec=calc youtube.com',
    'file:///youtube.com/a.mp3',
    'C:\\Music\\spotify.com\\a.mp3',
    '',
    undefined,
  ])('rejects %s', (url) => {
    expect(detectPlatformFromUrl(url)).toBeUndefined();
  });
});
