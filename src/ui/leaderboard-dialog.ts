import { rankNameKey, rankOf } from '../game/rank';
import { formatNumber, t } from '../i18n/i18n';
import type { MessageKey } from '../i18n/messages';
import { fetchTopScores, ScoreApiError, type ScoreRow } from '../leaderboard/score-api';
import { requireElement } from './dom';
import { trackEvent } from './event-tracker';

const ME_ROW_CLASS = 'ranking__row--me';
const NICKNAME_CELL_CLASS = 'ranking__nickname';
const SCORE_CELL_CLASS = 'ranking__score';

export class LeaderboardDialog {
  private readonly dialog: HTMLDialogElement = requireElement('ranking-dialog', HTMLDialogElement);
  private readonly status: HTMLParagraphElement = requireElement('ranking-status', HTMLParagraphElement);
  private readonly table: HTMLTableElement = requireElement('ranking-table', HTMLTableElement);
  private readonly rows: HTMLTableSectionElement = requireElement('ranking-rows', HTMLTableSectionElement);
  private listRequest = 0;

  constructor() {
    requireElement('ranking-close', HTMLButtonElement).addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', (event: MouseEvent) => {
      if (event.target === this.dialog) {
        this.dialog.close();
      }
    });
    this.dialog.addEventListener('close', () => {
      this.listRequest += 1;
    });
  }

  open(highlightId: number | null): void {
    this.listRequest += 1;
    this.showStatus('rankingLoading');
    this.dialog.showModal();
    trackEvent('ranking_open');
    void this.load(highlightId, this.listRequest);
  }

  private async load(highlightId: number | null, request: number): Promise<void> {
    let rows: readonly ScoreRow[];
    try {
      rows = await fetchTopScores();
    } catch (error) {
      if (!(error instanceof ScoreApiError)) {
        throw error;
      }
      console.error('leaderboard.load_failed', { operation: error.operation, status: error.status, body: error.body });
      if (request === this.listRequest) {
        this.showStatus('rankingFailed');
      }
      return;
    }
    if (request !== this.listRequest) {
      return;
    }
    if (rows.length === 0) {
      this.showStatus('rankingEmpty');
      return;
    }
    this.rows.replaceChildren(...rows.map((row: ScoreRow, index: number) => this.rowOf(row, index, highlightId)));
    this.status.hidden = true;
    this.table.hidden = false;
  }

  private showStatus(key: MessageKey): void {
    this.status.textContent = t(key);
    this.status.hidden = false;
    this.table.hidden = true;
    this.rows.replaceChildren();
  }

  private rowOf(row: ScoreRow, index: number, highlightId: number | null): HTMLTableRowElement {
    const isMe = row.id === highlightId;
    const element = document.createElement('tr');
    element.classList.toggle(ME_ROW_CLASS, isMe);
    element.append(
      cellOf(formatNumber(index + 1)),
      cellOf(isMe ? `${row.nickname}${t('rankingMe')}` : row.nickname, NICKNAME_CELL_CLASS),
      cellOf(t(rankNameKey(rankOf(row.score)))),
      cellOf(formatNumber(row.score), SCORE_CELL_CLASS),
    );
    return element;
  }
}

function cellOf(text: string, className?: string): HTMLTableCellElement {
  const cell = document.createElement('td');
  cell.textContent = text;
  if (className !== undefined) {
    cell.className = className;
  }
  return cell;
}
