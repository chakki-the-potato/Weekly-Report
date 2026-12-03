import { t } from '../i18n/i18n';
import { isRoomCode, normalizeRoomCode } from '../versus/protocol';
import { requireElement } from './dom';

const ENTER_KEY = 'Enter';

export interface VersusHomeHost {
  create(): void;
  join(code: string): void;
  back(): void;
}

export class VersusHome {
  private readonly createButton: HTMLButtonElement = requireElement('versus-create', HTMLButtonElement);
  private readonly joinButton: HTMLButtonElement = requireElement('versus-join', HTMLButtonElement);
  private readonly codeInput: HTMLInputElement = requireElement('versus-code-input', HTMLInputElement);
  private readonly status: HTMLParagraphElement = requireElement('versus-home-status', HTMLParagraphElement);
  private readonly errorText: HTMLParagraphElement = requireElement('versus-home-error', HTMLParagraphElement);

  constructor(host: VersusHomeHost) {
    this.createButton.addEventListener('click', () => host.create());
    this.joinButton.addEventListener('click', () => this.submit(host));
    this.codeInput.addEventListener('keydown', (event: KeyboardEvent) => {
      if (event.key === ENTER_KEY && !event.isComposing) {
        this.submit(host);
      }
    });
    requireElement('versus-home-back', HTMLButtonElement).addEventListener('click', () => host.back());
  }

  reset(error: string | null): void {
    this.setBusy(false);
    this.codeInput.value = '';
    if (error === null) {
      this.clearError();
    } else {
      this.showError(error);
    }
  }

  setBusy(busy: boolean): void {
    this.createButton.disabled = busy;
    this.joinButton.disabled = busy;
    this.status.hidden = !busy;
    this.status.textContent = busy ? t('versusConnecting') : '';
  }

  showError(message: string): void {
    this.errorText.textContent = message;
    this.errorText.hidden = false;
  }

  clearError(): void {
    this.errorText.textContent = '';
    this.errorText.hidden = true;
  }

  private submit(host: VersusHomeHost): void {
    const code = normalizeRoomCode(this.codeInput.value);
    if (!isRoomCode(code)) {
      this.showError(t('versusInvalidCode'));
      return;
    }
    this.clearError();
    host.join(code);
  }
}
