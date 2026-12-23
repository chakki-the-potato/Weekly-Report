import { formatNumber, t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import { loadRuns, type SavedRun } from '../solo/run-save';
import type { Challenge } from './challenge-link';
import { runToResume } from './challenge-runs';
import { requireElement } from './dom';

const PRIMARY_CLASS = 'button--primary';

export interface ResumeOfferHost {
  challenge(): Challenge | null;
  resume(run: SavedRun): void;
}

export class ResumeOffer {
  private readonly resumeButton: HTMLButtonElement = requireElement('start-resume', HTMLButtonElement);
  private readonly playButton: HTMLButtonElement = requireElement('start-play', HTMLButtonElement);
  private saved: SavedRun | null = null;

  constructor(private readonly host: ResumeOfferHost) {
    this.resumeButton.addEventListener('click', () => {
      const offeredSeed = this.saved?.seed;
      this.refresh();
      if (this.saved !== null && this.saved.seed === offeredSeed) {
        host.resume(this.saved);
      }
    });
  }

  refresh(): void {
    const challenge = this.host.challenge();
    this.saved = runToResume(loadRuns(), challenge);
    const leadsWithResume = this.saved !== null && challenge === null;
    this.resumeButton.hidden = this.saved === null;
    this.resumeButton.textContent = t('startResume', { score: formatNumber(this.saved?.sync.score ?? 0) });
    this.resumeButton.classList.toggle(PRIMARY_CLASS, leadsWithResume);
    this.playButton.classList.toggle(PRIMARY_CLASS, !leadsWithResume);
    this.playButton.textContent = t(this.playLabel(challenge));
    if (leadsWithResume) {
      this.playButton.before(this.resumeButton);
    } else {
      this.playButton.after(this.resumeButton);
    }
  }

  private playLabel(challenge: Challenge | null): MessageKey {
    if (challenge !== null) {
      return 'startChallenge';
    }
    return this.saved === null ? 'startPlay' : 'startNew';
  }
}
