import { t } from '../i18n/i18n';

const SITE_URL = 'https://weekmemo.com/';

const SHARE_CANCELLED = 'AbortError';
const TOUCH_DEVICE_QUERY = '(pointer: coarse)';
const X_INTENT_URL = 'https://x.com/intent/post';
const THREADS_INTENT_URL = 'https://www.threads.net/intent/post';

export type ShareSheetResult = 'shared' | 'cancelled' | 'failed';

export function canUseShareSheet(): boolean {
  return window.matchMedia(TOUCH_DEVICE_QUERY).matches && typeof navigator.share === 'function';
}

export async function copyTextAndLink(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(`${t('shareText')}\n${SITE_URL}`);
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
    console.error('share.copy_failed', { url: SITE_URL, reason: error.name, detail: error.message });
    return false;
  }
  return true;
}

export async function openShareSheet(): Promise<ShareSheetResult> {
  try {
    await navigator.share({ title: t('defaultName'), text: t('shareText'), url: SITE_URL });
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
    if (error.name === SHARE_CANCELLED) {
      return 'cancelled';
    }
    console.error('share.sheet_failed', { url: SITE_URL, reason: error.name, detail: error.message });
    return 'failed';
  }
  return 'shared';
}

export function xIntentUrl(): string {
  const url = new URL(X_INTENT_URL);
  url.search = new URLSearchParams({ text: t('shareText'), url: SITE_URL }).toString();
  return url.toString();
}

export function threadsIntentUrl(): string {
  const url = new URL(THREADS_INTENT_URL);
  url.search = new URLSearchParams({ text: `${t('shareText')}\n${SITE_URL}` }).toString();
  return url.toString();
}
