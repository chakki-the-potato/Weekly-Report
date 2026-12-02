import { isLocale, type Locale } from '../i18n/locale';

export const SITE_URL = 'https://weekmemo.com/';

const SCORE_PARAM = 's';
const LOCALE_PARAM = 'l';
const DEFAULT_LOCALE: Locale = 'ko';
const SCORE_PATTERN = /^[0-9]{1,9}$/;

export function challengeUrl(score: number, locale: Locale): string {
  if (score <= 0) {
    return SITE_URL;
  }
  const url = new URL(SITE_URL);
  url.searchParams.set(SCORE_PARAM, String(score));
  url.searchParams.set(LOCALE_PARAM, locale);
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

export function readChallengeLocale(search: string): Locale {
  const raw = new URLSearchParams(search).get(LOCALE_PARAM);
  return isLocale(raw) ? raw : DEFAULT_LOCALE;
}
