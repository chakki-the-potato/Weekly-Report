import type { Locale } from '../i18n/locale';
import { LINK_LOCALE_PARAM } from '../links/link-locale';
import { withoutParams } from '../links/search-params';

export const SITE_URL = 'https://weekmemo.com/';

const SCORE_PARAM = 's';
const SEED_PARAM = 'g';
const SCORE_PATTERN = /^[0-9]{1,9}$/;
const SEED_PATTERN = /^[0-9a-z]{1,7}$/;
const SEED_RADIX = 36;
const MAX_SEED = 0xffffffff;

export interface Challenge {
  readonly score: number;
  readonly seed: number | null;
}

export function challengeUrl(score: number, locale: Locale, seed: number | null = null): string {
  if (score <= 0) {
    return SITE_URL;
  }
  const url = new URL(SITE_URL);
  url.searchParams.set(SCORE_PARAM, String(score));
  url.searchParams.set(LINK_LOCALE_PARAM, locale);
  if (seed !== null) {
    url.searchParams.set(SEED_PARAM, seed.toString(SEED_RADIX));
  }
  return url.toString();
}

export function readChallengeScore(search: string): number | null {
  const raw = new URLSearchParams(search).get(SCORE_PARAM);
  if (raw === null || !SCORE_PATTERN.test(raw)) {
    return null;
  }
  const score = Number(raw);
  return score > 0 ? score : null;
}

export function readChallengeSeed(search: string): number | null {
  const raw = new URLSearchParams(search).get(SEED_PARAM);
  if (raw === null || !SEED_PATTERN.test(raw)) {
    return null;
  }
  const seed = Number.parseInt(raw, SEED_RADIX);
  return seed <= MAX_SEED ? seed : null;
}

export function readChallenge(search: string): Challenge | null {
  const score = readChallengeScore(search);
  return score === null ? null : { score, seed: readChallengeSeed(search) };
}

export function withoutChallenge(search: string): string {
  return withoutParams(search, [SCORE_PARAM, LINK_LOCALE_PARAM, SEED_PARAM]);
}
