import { t } from '../i18n/i18n';
import { requireElement } from './dom';

const SITE_URL = 'https://weekmemo.com/';
const STATUS_DURATION_MS = 2500;
const SHARE_CANCELLED = 'AbortError';
const TOUCH_DEVICE_QUERY = '(pointer: coarse)';

export class ShareActions {
  private readonly button: HTMLButtonElement = requireElement('start-share', HTMLButtonElement);
  private statusTimer: number | undefined;

  constructor() {
    this.button.addEventListener('click', () => {
      void this.share();
    });
  }

  private share(): Promise<void> {
    const touchDevice = window.matchMedia(TOUCH_DEVICE_QUERY).matches;
    return touchDevice && typeof navigator.share === 'function' ? this.openShareSheet() : this.copyLink();
  }

  private async copyLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(SITE_URL);
    } catch (error) {
      if (!(error instanceof DOMException)) {
        throw error;
      }
      console.error('share.copy_failed', { url: SITE_URL, reason: error.name, detail: error.message });
      this.announce(t('shareCopyFailed'));
      return;
    }
    this.announce(t('shareCopied'));
  }

  private async openShareSheet(): Promise<void> {
    try {
      await navigator.share({ title: t('defaultName'), url: SITE_URL });
    } catch (error) {
      if (!(error instanceof DOMException)) {
        throw error;
      }
      if (error.name === SHARE_CANCELLED) {
        return;
      }
      console.error('share.sheet_failed', { url: SITE_URL, reason: error.name, detail: error.message });
      this.announce(t('shareSheetFailed'));
    }
  }

  private announce(message: string): void {
    window.clearTimeout(this.statusTimer);
    this.button.textContent = message;
    this.statusTimer = window.setTimeout(() => {
      this.button.textContent = t('shareTitle');
    }, STATUS_DURATION_MS);
  }
}
