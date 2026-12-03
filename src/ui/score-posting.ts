import { formatNumber, t } from '../i18n/i18n';
import { fetchPosition, ScoreApiError, submitScore } from '../leaderboard/score-api';
import { requireElement } from './dom';
import { trackEvent } from './event-tracker';

export class ScorePosting {
  private readonly line: HTMLParagraphElement = requireElement('game-over-ranking', HTMLParagraphElement);
  private request = 0;
  private gameRowId: number | null = null;
  private lastRowId: number | null = null;

  get currentId(): number | null {
    return this.gameRowId;
  }

  get lastId(): number | null {
    return this.lastRowId;
  }

  reset(): void {
    this.request += 1;
    this.gameRowId = null;
    this.line.hidden = true;
    this.line.textContent = '';
  }

  post(nickname: string, score: number): void {
    this.reset();
    if (score <= 0) {
      return;
    }
    this.line.hidden = false;
    if (nickname === '') {
      this.line.textContent = t('rankingHint');
      return;
    }
    this.line.textContent = t('rankingSubmitting');
    void this.submit(nickname, score, this.request);
  }

  private async submit(nickname: string, score: number, request: number): Promise<void> {
    try {
      const row = await submitScore(nickname, score);
      trackEvent('score_submit');
      if (request !== this.request) {
        return;
      }
      this.gameRowId = row.id;
      this.lastRowId = row.id;
      const position = await fetchPosition(score);
      if (request === this.request) {
        this.line.textContent = t('rankingSubmitted', { nickname: row.nickname, position: formatNumber(position) });
      }
    } catch (error) {
      if (!(error instanceof ScoreApiError)) {
        throw error;
      }
      console.error('leaderboard.submit_failed', {
        operation: error.operation,
        status: error.status,
        body: error.body,
        score,
      });
      if (request === this.request) {
        this.line.textContent = t(error.operation === 'position' ? 'rankingSubmittedUnranked' : 'rankingSubmitFailed');
      }
    }
  }
}
