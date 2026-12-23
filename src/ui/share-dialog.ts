import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import type { Challenge } from './challenge-link';
import { requireElement } from './dom';
import { trackEvent, trackShare } from './event-tracker';
import { renderScoreCard } from './score-card';
import {
  canUseShareSheet,
  copyTextAndLink,
  openShareSheet,
  shareText,
  shareUrl,
  threadsIntentUrl,
  xIntentUrl,
} from './share-actions';

const STATUS_DURATION_MS = 2500;
const DEFAULT_IMAGE = '/og.png';
const DEFAULT_IMAGE_NAME = 'weekmemo.png';
const SCORE_IMAGE_NAME = 'weekmemo-score.png';

interface StatusLabel {
  readonly element: HTMLButtonElement;
  readonly restoreKey: MessageKey;
  timer: number | undefined;
}

export class ShareDialog {
  private readonly dialog: HTMLDialogElement = requireElement('share-dialog', HTMLDialogElement);
  private readonly sheetButton: HTMLButtonElement = requireElement('share-sheet', HTMLButtonElement);
  private readonly copyButton: HTMLButtonElement = requireElement('share-copy', HTMLButtonElement);
  private readonly xLink: HTMLAnchorElement = requireElement('share-x', HTMLAnchorElement);
  private readonly threadsLink: HTMLAnchorElement = requireElement('share-threads', HTMLAnchorElement);
  private readonly saveLink: HTMLAnchorElement = requireElement('share-save', HTMLAnchorElement);
  private readonly image: HTMLImageElement = requireElement('share-image', HTMLImageElement);
  private readonly text: HTMLParagraphElement = requireElement('share-text', HTMLParagraphElement);
  private readonly url: HTMLParagraphElement = requireElement('share-url', HTMLParagraphElement);
  private readonly sheetStatus: StatusLabel = { element: this.sheetButton, restoreKey: 'shareSheet', timer: undefined };
  private readonly copyStatus: StatusLabel = { element: this.copyButton, restoreKey: 'shareCopy', timer: undefined };
  private run: Challenge = { score: 0, seed: null };
  private cardUrl: string | null = null;
  private cardFile: File | null = null;
  private cardRequest = 0;

  private readonly photos: () => Promise<readonly HTMLImageElement[]>;

  constructor(best: () => number, photos: () => Promise<readonly HTMLImageElement[]>) {
    this.photos = photos;
    requireElement('start-share', HTMLButtonElement).addEventListener('click', () =>
      this.open({ score: best(), seed: null }),
    );
    requireElement('share-close', HTMLButtonElement).addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', (event: MouseEvent) => {
      if (event.target === this.dialog) {
        this.dialog.close();
      }
    });
    this.dialog.addEventListener('close', () => {
      this.resetStatus(this.sheetStatus);
      this.resetStatus(this.copyStatus);
      this.releaseCard();
    });
    this.sheetButton.addEventListener('click', () => {
      void this.shareViaSheet();
    });
    this.copyButton.addEventListener('click', () => {
      void this.copy();
    });
    this.xLink.addEventListener('click', () => trackShare('x'));
    this.threadsLink.addEventListener('click', () => trackShare('threads'));
    this.saveLink.addEventListener('click', () => trackShare('save'));
  }

  open(run: Challenge): void {
    this.releaseCard();
    this.run = run;
    this.sheetButton.hidden = !canUseShareSheet();
    this.xLink.href = xIntentUrl(run);
    this.threadsLink.href = threadsIntentUrl(run);
    this.text.textContent = shareText(run);
    this.url.textContent = shareUrl(run);
    if (run.score > 0) {
      this.image.removeAttribute('src');
      this.saveLink.removeAttribute('href');
      this.saveLink.download = SCORE_IMAGE_NAME;
      void this.showCard(run.score);
    } else {
      this.image.src = DEFAULT_IMAGE;
      this.saveLink.href = DEFAULT_IMAGE;
      this.saveLink.download = DEFAULT_IMAGE_NAME;
    }
    this.dialog.showModal();
    trackEvent('share_open');
  }

  private async showCard(score: number): Promise<void> {
    const request = this.cardRequest;
    let blob: Blob;
    try {
      blob = await renderScoreCard(score, await this.photos());
    } catch (error) {
      if (!(error instanceof Error)) {
        throw error;
      }
      console.error('share.card_failed', { score, reason: error.name, detail: error.message });
      return;
    }
    if (request !== this.cardRequest) {
      return;
    }
    this.cardFile = new File([blob], SCORE_IMAGE_NAME, { type: blob.type });
    this.cardUrl = URL.createObjectURL(blob);
    this.image.src = this.cardUrl;
    this.saveLink.href = this.cardUrl;
  }

  private releaseCard(): void {
    this.cardRequest += 1;
    this.cardFile = null;
    if (this.cardUrl !== null) {
      URL.revokeObjectURL(this.cardUrl);
      this.cardUrl = null;
    }
  }

  private async copy(): Promise<void> {
    const copied = await copyTextAndLink(this.run);
    if (copied) {
      trackShare('copy');
    }
    this.showStatus(this.copyStatus, t(copied ? 'shareCopied' : 'shareCopyFailed'));
  }

  private async shareViaSheet(): Promise<void> {
    const result = await openShareSheet(this.run, this.cardFile);
    if (result === 'shared') {
      trackShare('sheet');
      this.dialog.close();
    } else if (result === 'failed') {
      this.showStatus(this.sheetStatus, t('shareSheetFailed'));
    }
  }

  private showStatus(status: StatusLabel, message: string): void {
    window.clearTimeout(status.timer);
    status.element.textContent = message;
    status.timer = window.setTimeout(() => this.resetStatus(status), STATUS_DURATION_MS);
  }

  private resetStatus(status: StatusLabel): void {
    window.clearTimeout(status.timer);
    status.timer = undefined;
    status.element.textContent = t(status.restoreKey);
  }
}
