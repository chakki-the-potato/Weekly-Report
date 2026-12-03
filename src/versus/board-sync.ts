import { sameBoard } from './board-snapshot';

export const BOARD_SEND_INTERVAL_MS = 200;

export class BoardSync {
  private lastSent: readonly number[] = [];
  private lastSentAt = Number.NEGATIVE_INFINITY;
  private pending: readonly number[] | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly send: (board: readonly number[]) => void) {}

  offer(board: readonly number[]): void {
    if (sameBoard(board, this.pending ?? this.lastSent)) {
      return;
    }
    this.pending = board;
    if (this.timer !== null) {
      return;
    }
    const wait = this.lastSentAt + BOARD_SEND_INTERVAL_MS - performance.now();
    if (wait <= 0) {
      this.flush();
      return;
    }
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, wait);
  }

  reset(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pending = null;
    this.lastSent = [];
    this.lastSentAt = Number.NEGATIVE_INFINITY;
  }

  private flush(): void {
    const board = this.pending;
    if (board === null) {
      return;
    }
    this.pending = null;
    this.lastSent = board;
    this.lastSentAt = performance.now();
    this.send(board);
  }
}
