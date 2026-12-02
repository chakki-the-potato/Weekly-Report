import { describe, expect, it } from 'vitest';
import { SITE_URL, challengeUrl, readChallengeLocale, readChallengeScore } from '../src/ui/challenge-link';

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

describe('challenge locale', () => {
  it('reads a supported locale', () => {
    expect(readChallengeLocale('?s=1&l=en')).toBe('en');
    expect(readChallengeLocale('?l=ko&s=1')).toBe('ko');
  });

  it('falls back to Korean for anything else', () => {
    expect(readChallengeLocale('')).toBe('ko');
    expect(readChallengeLocale('?s=1')).toBe('ko');
    expect(readChallengeLocale('?l=EN')).toBe('ko');
    expect(readChallengeLocale('?l=fr')).toBe('ko');
  });
});
