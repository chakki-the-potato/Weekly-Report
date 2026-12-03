import { t } from '../i18n/i18n';
import type { StoredDocument } from '../document/document-store';
import { requireElement } from './dom';

export interface DocumentSectionHost {
  chosen(file: File): void;
  reset(): void;
}

/** The "My document" block on the settings screen: choose a file, see which one is in use, go back to the report. */
export class DocumentSection {
  private readonly fileInput: HTMLInputElement = requireElement('settings-document-file', HTMLInputElement);
  private readonly chooseLabel: HTMLSpanElement = requireElement('settings-document-choose', HTMLSpanElement);
  private readonly current: HTMLParagraphElement = requireElement('settings-document-current', HTMLParagraphElement);
  private readonly resetButton: HTMLButtonElement = requireElement('settings-document-reset', HTMLButtonElement);
  private readonly errorText: HTMLParagraphElement = requireElement('settings-document-error', HTMLParagraphElement);

  constructor(host: DocumentSectionHost) {
    this.fileInput.addEventListener('change', () => {
      const file = this.fileInput.files?.item(0) ?? null;
      this.fileInput.value = '';
      if (file !== null) {
        host.chosen(file);
      }
    });
    this.resetButton.addEventListener('click', () => {
      if (window.confirm(t('documentResetConfirm'))) {
        host.reset();
      }
    });
  }

  open(): void {
    this.fileInput.click();
  }

  show(stored: StoredDocument | null): void {
    this.current.hidden = stored === null;
    this.current.textContent = stored === null ? '' : t('documentCurrent', { file: stored.fileName });
    this.resetButton.hidden = stored === null;
    this.chooseLabel.textContent = t(stored === null ? 'documentChoose' : 'documentReplace');
  }

  showError(text: string | null): void {
    this.errorText.textContent = text ?? '';
    this.errorText.hidden = text === null;
  }
}
