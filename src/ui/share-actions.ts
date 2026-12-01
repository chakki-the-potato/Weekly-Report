import { t } from '../i18n/i18n';
import { requireElement } from './dom';

const SITE_URL = 'https://weekmemo.com/';
const STATUS_DURATION_MS = 2500;
const SHARE_CANCELLED = 'AbortError';

export class ShareActions {
  private readonly status: HTMLParagraphElement = requireElement('share-status', HTMLParagraphElement);
  private statusTimer: number | undefined;

  constructor() {
    requireElement('share-copy', HTMLButtonElement).addEventListener('click', () => {
      void this.copyLink();
    });
    const sheetButton = requireElement('share-sheet', HTMLButtonElement);
    sheetButton.hidden = typeof navigator.share !== 'function';
    sheetButton.addEventListener('click', () => {
      void this.openShareSheet();
    });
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
    this.status.textContent = message;
    this.statusTimer = window.setTimeout(() => {
      this.status.textContent = '';
    }, STATUS_DURATION_MS);
  }
}
