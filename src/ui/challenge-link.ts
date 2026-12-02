export const SITE_URL = 'https://weekmemo.com/';

const SCORE_PARAM = 's';
const SCORE_PATTERN = /^[0-9]{1,9}$/;

export function challengeUrl(score: number): string {
  if (score <= 0) {
    return SITE_URL;
  }
  const url = new URL(SITE_URL);
  url.searchParams.set(SCORE_PARAM, String(score));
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
