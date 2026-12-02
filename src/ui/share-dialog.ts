import { t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import { requireElement } from './dom';
import { canUseShareSheet, copyTextAndLink, openShareSheet, threadsIntentUrl, xIntentUrl } from './share-actions';

const STATUS_DURATION_MS = 2500;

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
  private readonly sheetStatus: StatusLabel = { element: this.sheetButton, restoreKey: 'shareSheet', timer: undefined };
  private readonly copyStatus: StatusLabel = { element: this.copyButton, restoreKey: 'shareCopy', timer: undefined };

  constructor() {
    requireElement('start-share', HTMLButtonElement).addEventListener('click', () => this.open());
    requireElement('share-close', HTMLButtonElement).addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', (event: MouseEvent) => {
      if (event.target === this.dialog) {
        this.dialog.close();
      }
    });
    this.dialog.addEventListener('close', () => {
      this.resetStatus(this.sheetStatus);
      this.resetStatus(this.copyStatus);
    });
    this.sheetButton.addEventListener('click', () => {
      void this.shareViaSheet();
    });
    this.copyButton.addEventListener('click', () => {
      void this.copy();
    });
  }

  private open(): void {
    this.sheetButton.hidden = !canUseShareSheet();
    this.xLink.href = xIntentUrl();
    this.threadsLink.href = threadsIntentUrl();
    this.dialog.showModal();
  }

  private async copy(): Promise<void> {
    const copied = await copyTextAndLink();
    this.showStatus(this.copyStatus, t(copied ? 'shareCopied' : 'shareCopyFailed'));
  }

  private async shareViaSheet(): Promise<void> {
    const result = await openShareSheet();
    if (result === 'shared') {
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
