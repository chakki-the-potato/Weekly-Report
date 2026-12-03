import { t } from '../i18n/i18n';
import type { PauseReason } from '../versus/protocol';
import { requireElement } from './dom';

const SECOND_MS = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PAD = 2;

function formatWaited(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${String(seconds).padStart(SECONDS_PAD, '0')}`;
}

export class VersusPause {
  private readonly overlay: HTMLDivElement = requireElement('versus-pause', HTMLDivElement);
  private readonly note: HTMLParagraphElement = requireElement('versus-pause-note', HTMLParagraphElement);
  private readonly timerText: HTMLParagraphElement = requireElement('versus-pause-timer', HTMLParagraphElement);
  private readonly hint: HTMLParagraphElement = requireElement('versus-pause-hint', HTMLParagraphElement);
  private readonly offline: HTMLDivElement = requireElement('versus-offline', HTMLDivElement);
  private interval: ReturnType<typeof setInterval> | null = null;
  private since = 0;

  constructor(leave: () => void) {
    requireElement('versus-pause-leave', HTMLButtonElement).addEventListener('click', leave);
  }

  show(reason: PauseReason, friendName: string): void {
    this.note.textContent =
      reason === 'away' ? t('versusPausedAway', { name: friendName }) : t('versusPausedOffline', { name: friendName });
    this.hint.hidden = reason !== 'offline';
    if (this.interval === null) {
      this.since = performance.now();
      this.interval = setInterval(this.renderTimer, SECOND_MS);
    }
    this.renderTimer();
    this.overlay.hidden = false;
  }

  hide(): void {
    if (this.interval !== null) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.overlay.hidden = true;
  }

  setOffline(isOffline: boolean): void {
    this.offline.hidden = !isOffline;
  }

  private readonly renderTimer = (): void => {
    const waited = Math.floor((performance.now() - this.since) / SECOND_MS);
    this.timerText.textContent = t('versusWaited', { time: formatWaited(waited) });
  };
}
