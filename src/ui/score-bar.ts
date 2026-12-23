import { formatNumber, t } from '../i18n/i18n';
import { requireElement } from './dom';

export class ScoreBar {
  private readonly score: HTMLOutputElement = requireElement('game-score', HTMLOutputElement);
  private readonly goalLabel: HTMLSpanElement = requireElement('game-goal-label', HTMLSpanElement);
  private readonly goal: HTMLSpanElement = requireElement('game-goal', HTMLSpanElement);

  show(score: number, best: number, target: number | null): void {
    const isChasing = target !== null && score <= target;
    this.score.textContent = formatNumber(score);
    this.goalLabel.textContent = t(isChasing ? 'goalLabel' : 'bestLabel');
    this.goal.textContent = formatNumber(isChasing ? target : Math.max(score, best));
  }
}
