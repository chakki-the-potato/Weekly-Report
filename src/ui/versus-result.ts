import { formatNumber, t } from '../i18n/i18n';
import { requireElement } from './dom';

export type MatchOutcome = 'won' | 'lost' | 'draw';

export interface VersusResultHost {
  rematch(): void;
  leave(): void;
}

const TITLE_KEYS = { won: 'versusWon', lost: 'versusLost', draw: 'versusDraw' } as const;

export class VersusResult {
  private readonly overlay: HTMLDivElement = requireElement('versus-result', HTMLDivElement);
  private readonly title: HTMLParagraphElement = requireElement('versus-result-title', HTMLParagraphElement);
  private readonly score: HTMLParagraphElement = requireElement('versus-result-score', HTMLParagraphElement);
  private readonly note: HTMLParagraphElement = requireElement('versus-result-note', HTMLParagraphElement);
  private readonly rematchButton: HTMLButtonElement = requireElement('versus-rematch', HTMLButtonElement);
  private readonly wait: HTMLParagraphElement = requireElement('versus-result-wait', HTMLParagraphElement);
  private waiting = false;

  constructor(host: VersusResultHost) {
    this.rematchButton.addEventListener('click', () => {
      this.waiting = true;
      this.rematchButton.disabled = true;
      this.wait.textContent = t('versusWaitRematch');
      this.wait.hidden = false;
      host.rematch();
    });
    requireElement('versus-result-leave', HTMLButtonElement).addEventListener('click', () => host.leave());
  }

  get isShown(): boolean {
    return !this.overlay.hidden;
  }

  show(outcome: MatchOutcome, score: number, friendName: string): void {
    this.waiting = false;
    this.title.textContent = t(TITLE_KEYS[outcome]);
    this.score.textContent = formatNumber(score);
    this.note.textContent =
      outcome === 'won' ? t('versusWonNote', { name: friendName }) : outcome === 'lost' ? t('versusLostNote') : '';
    this.note.hidden = outcome === 'draw';
    this.rematchButton.hidden = outcome === 'draw';
    this.rematchButton.disabled = false;
    this.wait.hidden = true;
    this.overlay.hidden = false;
  }

  showFriendRematch(friendName: string | null): void {
    if (this.waiting || this.rematchButton.hidden) {
      return;
    }
    this.wait.hidden = friendName === null;
    this.wait.textContent = friendName === null ? '' : t('versusFriendRematch', { name: friendName });
  }

  closeRoom(): void {
    this.rematchButton.hidden = true;
    this.wait.hidden = true;
  }

  hide(): void {
    this.overlay.hidden = true;
  }
}
