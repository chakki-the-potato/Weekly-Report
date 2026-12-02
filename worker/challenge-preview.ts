import { rankNameKey, rankOf } from '../src/game/rank';
import type { Locale } from '../src/i18n/locale';
import { translate } from '../src/i18n/messages';
import { challengeUrl, readChallengeLocale, readChallengeScore } from '../src/ui/challenge-link';

const NUMBER_LOCALES: Readonly<Record<Locale, string>> = { ko: 'ko-KR', en: 'en-US' };
const IMAGE_BASE_URL = 'https://weekmemo.com/og/';

export interface ChallengePreview {
  readonly title: string;
  readonly description: string;
  readonly image: string;
  readonly url: string;
}

export function challengePreview(search: string): ChallengePreview | null {
  const score = readChallengeScore(search);
  if (score === null) {
    return null;
  }
  const locale = readChallengeLocale(search);
  const rank = rankOf(score);
  return {
    title: translate(locale, 'challengePreviewTitle', {
      score: score.toLocaleString(NUMBER_LOCALES[locale]),
      rank: translate(locale, rankNameKey(rank)),
    }),
    description: translate(locale, 'challengePreviewDescription'),
    image: `${IMAGE_BASE_URL}rank-${rank.key}-${locale}.png`,
    url: challengeUrl(score, locale),
  };
}
