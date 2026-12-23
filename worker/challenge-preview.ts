import { rankNameKey, rankOf } from '../src/game/rank';
import type { Locale } from '../src/i18n/locale';
import { translate } from '../src/i18n/messages';
import { readLinkLocale } from '../src/links/link-locale';
import { challengeUrl, readChallengeScore, readChallengeSeed } from '../src/ui/challenge-link';
import type { LinkPreview } from './link-preview';

const NUMBER_LOCALES: Readonly<Record<Locale, string>> = { ko: 'ko-KR', en: 'en-US' };
const IMAGE_BASE_URL = 'https://weekmemo.com/og/';

export function challengePreview(search: string): LinkPreview | null {
  const score = readChallengeScore(search);
  if (score === null) {
    return null;
  }
  const locale = readLinkLocale(search);
  const rank = rankOf(score);
  return {
    title: translate(locale, 'challengePreviewTitle', {
      score: score.toLocaleString(NUMBER_LOCALES[locale]),
      rank: translate(locale, rankNameKey(rank)),
    }),
    description: translate(locale, 'challengePreviewDescription'),
    image: `${IMAGE_BASE_URL}rank-${rank.key}-${locale}.png`,
    url: challengeUrl(score, locale, readChallengeSeed(search)),
  };
}
