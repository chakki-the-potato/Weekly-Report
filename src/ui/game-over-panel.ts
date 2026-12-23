import { nextRankOf, rankNameKey, rankOf } from '../game/rank';
import { formatNumber, t } from '../i18n/i18n';
import { requireElement } from './dom';

const RECORD_NOTE_CLASS = 'overlay__note--record';

export interface FinishedRun {
  readonly score: number;
  readonly previousBest: number;
  readonly target: number | null;
}

export class GameOverPanel {
  private readonly overlay: HTMLDivElement = requireElement('game-over', HTMLDivElement);
  private readonly score: HTMLParagraphElement = requireElement('game-over-score', HTMLParagraphElement);
  private readonly note: HTMLParagraphElement = requireElement('game-over-note', HTMLParagraphElement);
  private readonly rank: HTMLParagraphElement = requireElement('game-over-rank', HTMLParagraphElement);
  private readonly next: HTMLParagraphElement = requireElement('game-over-next', HTMLParagraphElement);
  private readonly challenge: HTMLParagraphElement = requireElement('game-over-challenge', HTMLParagraphElement);

  show(run: FinishedRun): void {
    const isRecord = run.score > run.previousBest;
    this.score.textContent = formatNumber(run.score);
    this.note.textContent = isRecord ? t('newRecord') : t('bestScore', { score: formatNumber(run.previousBest) });
    this.note.classList.toggle(RECORD_NOTE_CLASS, isRecord);
    this.rank.textContent = t(rankNameKey(rankOf(run.score)));
    this.next.textContent = this.nextRankText(run.score);
    this.challenge.hidden = run.target === null;
    this.challenge.textContent = run.target === null ? '' : this.challengeText(run.score, run.target);
    this.overlay.hidden = false;
  }

  hide(): void {
    this.overlay.hidden = true;
  }

  private nextRankText(score: number): string {
    const next = nextRankOf(score);
    return next === null
      ? t('rankTop')
      : t('rankNext', { rank: t(rankNameKey(next)), score: formatNumber(next.minScore) });
  }

  private challengeText(score: number, target: number): string {
    return score > target
      ? t('challengeWon', { score: formatNumber(target) })
      : t('challengeLost', { gap: formatNumber(target - score) });
  }
}
