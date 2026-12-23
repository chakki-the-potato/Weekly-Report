import { describe, expect, it } from 'vitest';
import { readLinkLocale } from '../src/links/link-locale';
import {
  SITE_URL,
  challengeUrl,
  readChallenge,
  readChallengeScore,
  readChallengeSeed,
  withoutChallenge,
} from '../src/ui/challenge-link';

describe('challenge link', () => {
  it('builds a challenge URL for positive scores', () => {
    expect(challengeUrl(1234, 'ko')).toBe('https://weekmemo.com/?s=1234&l=ko');
    expect(challengeUrl(1, 'en')).toBe('https://weekmemo.com/?s=1&l=en');
  });

  it('uses the plain site URL for a zero score', () => {
    expect(challengeUrl(0, 'en')).toBe(SITE_URL);
    expect(SITE_URL).toBe('https://weekmemo.com/');
  });

  it('accepts one to nine ASCII digits above zero', () => {
    expect(readChallengeScore('?s=1')).toBe(1);
    expect(readChallengeScore('?s=1234')).toBe(1234);
    expect(readChallengeScore('?s=999999999')).toBe(999999999);
    expect(readChallengeScore('?s=0042')).toBe(42);
    expect(readChallengeScore('?ref=x&s=500')).toBe(500);
  });

  it('rejects anything else', () => {
    expect(readChallengeScore('')).toBeNull();
    expect(readChallengeScore('?x=12')).toBeNull();
    expect(readChallengeScore('?s=')).toBeNull();
    expect(readChallengeScore('?s=0')).toBeNull();
    expect(readChallengeScore('?s=000')).toBeNull();
    expect(readChallengeScore('?s=-5')).toBeNull();
    expect(readChallengeScore('?s=1e3')).toBeNull();
    expect(readChallengeScore('?s=12a')).toBeNull();
    expect(readChallengeScore('?s=1.5')).toBeNull();
    expect(readChallengeScore('?s=%2012')).toBeNull();
    expect(readChallengeScore('?s=1234567890')).toBeNull();
    expect(readChallengeScore('?s=%D9%A1%D9%A2')).toBeNull();
  });
});

describe('link locale', () => {
  it('reads a supported locale', () => {
    expect(readLinkLocale('?s=1&l=en')).toBe('en');
    expect(readLinkLocale('?l=ko&s=1')).toBe('ko');
  });

  it('falls back to Korean for anything else', () => {
    expect(readLinkLocale('')).toBe('ko');
    expect(readLinkLocale('?s=1')).toBe('ko');
    expect(readLinkLocale('?l=EN')).toBe('ko');
    expect(readLinkLocale('?l=fr')).toBe('ko');
  });
});

describe('challenge seed', () => {
  it('survives a round trip through the link', () => {
    for (const seed of [0, 1, 123456789, 0xffffffff]) {
      expect(readChallenge(new URL(challengeUrl(52000, 'ko', seed)).search)).toEqual({ score: 52000, seed });
    }
  });

  it('still accepts older links without a seed', () => {
    expect(readChallenge('?s=52000&l=ko')).toEqual({ score: 52000, seed: null });
    expect(readChallenge('?g=abc')).toBeNull();
  });

  it('rejects a seed that is not a 32-bit number', () => {
    expect(readChallengeSeed('?g=zzzzzzz')).toBeNull();
    expect(readChallengeSeed('?g=-1')).toBeNull();
    expect(readChallengeSeed('?g=ABC')).toBeNull();
    expect(readChallengeSeed('?g=')).toBeNull();
  });

  it('removes only the challenge from the address', () => {
    expect(withoutChallenge('?s=1&l=ko&g=2')).toBe('');
    expect(withoutChallenge('?utm_source=x&s=1&l=ko&g=2')).toBe('?utm_source=x');
  });
});
