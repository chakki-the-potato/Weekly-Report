import { formatNumber, t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import { fetchPosition, isNicknameRejected, requestTicket, ScoreApiError, submitScore } from '../leaderboard/score-api';
import { requireElement } from './dom';
import { trackEvent } from './event-tracker';

export class ScorePosting {
  private readonly line: HTMLParagraphElement = requireElement('game-over-ranking', HTMLParagraphElement);
  private request = 0;
  private gameRowId: number | null = null;
  private lastRowId: number | null = null;
  private ticket: Promise<string | null> = Promise.resolve(null);
  private readyTicket: string | null = null;

  constructor(private readonly nicknameRejected: () => void) {}

  get currentId(): number | null {
    return this.gameRowId;
  }

  get lastId(): number | null {
    return this.lastRowId;
  }

  get currentTicket(): string | null {
    return this.readyTicket;
  }

  reset(): void {
    this.request += 1;
    this.gameRowId = null;
    this.line.hidden = true;
    this.line.textContent = '';
  }

  begin(savedTicket: string | null): void {
    this.reset();
    this.readyTicket = savedTicket;
    const ticket = savedTicket === null ? this.fetchTicket() : Promise.resolve(savedTicket);
    this.ticket = ticket;
    void ticket.then((value: string | null) => {
      if (this.ticket === ticket) {
        this.readyTicket = value;
      }
    });
  }

  post(nickname: string, score: number): void {
    this.reset();
    if (score <= 0 || nickname === '') {
      return;
    }
    this.line.hidden = false;
    this.line.textContent = t('rankingSubmitting');
    void this.submit(nickname, score, this.request);
  }

  private async fetchTicket(): Promise<string | null> {
    try {
      return await requestTicket();
    } catch (error) {
      if (!(error instanceof ScoreApiError)) {
        throw error;
      }
      console.error('leaderboard.ticket_failed', { operation: error.operation, status: error.status, body: error.body });
      return null;
    }
  }

  private failureMessage(error: ScoreApiError): MessageKey {
    if (error.operation === 'position') {
      return 'rankingSubmittedUnranked';
    }
    return isNicknameRejected(error) ? 'rankingNicknameRejected' : 'rankingSubmitFailed';
  }

  private async submit(nickname: string, score: number, request: number): Promise<void> {
    const ticket = await this.ticket;
    if (ticket === null) {
      if (request === this.request) {
        this.line.textContent = t('rankingSubmitFailed');
      }
      return;
    }
    try {
      const row = await submitScore(ticket, nickname, score);
      trackEvent('score_submit');
      if (request !== this.request) {
        return;
      }
      this.gameRowId = row.id;
      this.lastRowId = row.id;
      const position = await fetchPosition(score, 'week');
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
      if (request !== this.request) {
        return;
      }
      this.line.textContent = t(this.failureMessage(error));
      if (isNicknameRejected(error)) {
        this.nicknameRejected();
      }
    }
  }
}
