import { rankNameKey, rankOf } from '../game/rank';
import { currentLocale, formatNumber, t } from '../i18n/i18n';
import { challengeUrl, type Challenge } from './challenge-link';

const SHARE_CANCELLED = 'AbortError';
const TOUCH_DEVICE_QUERY = '(pointer: coarse)';
const X_INTENT_URL = 'https://x.com/intent/post';
const THREADS_INTENT_URL = 'https://www.threads.net/intent/post';

export type ShareSheetResult = 'shared' | 'cancelled' | 'failed';

export function shareText({ score }: Challenge): string {
  if (score <= 0) {
    return t('shareText');
  }
  return t('shareTextScore', { rank: t(rankNameKey(rankOf(score))), score: formatNumber(score) });
}

export function shareUrl({ score, seed }: Challenge): string {
  return challengeUrl(score, currentLocale(), seed);
}

export function canUseShareSheet(): boolean {
  return window.matchMedia(TOUCH_DEVICE_QUERY).matches && typeof navigator.share === 'function';
}

export async function copyTextAndLink(run: Challenge): Promise<boolean> {
  const url = shareUrl(run);
  try {
    await navigator.clipboard.writeText(`${shareText(run)}\n${url}`);
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
    console.error('share.copy_failed', { url, reason: error.name, detail: error.message });
    return false;
  }
  return true;
}

function canShareFile(file: File): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}

export async function openShareSheet(run: Challenge, card: File | null): Promise<ShareSheetResult> {
  const url = shareUrl(run);
  const base: ShareData = { title: t('defaultName'), text: shareText(run), url };
  const data: ShareData = card !== null && canShareFile(card) ? { ...base, files: [card] } : base;
  try {
    await navigator.share(data);
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
    if (error.name === SHARE_CANCELLED) {
      return 'cancelled';
    }
    console.error('share.sheet_failed', { url, reason: error.name, detail: error.message });
    return 'failed';
  }
  return 'shared';
}

export function xIntentUrl(run: Challenge): string {
  const url = new URL(X_INTENT_URL);
  url.search = new URLSearchParams({ text: shareText(run), url: shareUrl(run) }).toString();
  return url.toString();
}

export function threadsIntentUrl(run: Challenge): string {
  const url = new URL(THREADS_INTENT_URL);
  url.search = new URLSearchParams({ text: `${shareText(run)}\n${shareUrl(run)}` }).toString();
  return url.toString();
}
