import type { GameSync } from '../game/game';
import { MAX_PLAY_EVENTS, MAX_PLAY_MESSAGE_CHARS, type PlayMessage } from './protocol';

export const PLAY_SEND_INTERVAL_MS = 200;
export const PLAY_SYNC_INTERVAL_MS = 2000;

export interface PlaySource {
  stepCount(): number;
  takeEvents(): number[];
  sync(): GameSync;
}

export type PlaySend = (play: PlayMessage) => boolean;

export class PlayStream {
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastSyncAt = Number.NEGATIVE_INFINITY;
  private syncDue = true;

  constructor(
    private readonly source: PlaySource,
    private readonly send: PlaySend,
  ) {}

  start(): void {
    if (this.timer !== null) {
      return;
    }
    this.syncDue = true;
    this.flush();
    this.timer = setInterval(() => this.flush(), PLAY_SEND_INTERVAL_MS);
  }

  stop(): void {
    if (this.timer === null) {
      return;
    }
    clearInterval(this.timer);
    this.timer = null;
    this.flush();
  }

  reset(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.source.takeEvents();
    this.lastSyncAt = Number.NEGATIVE_INFINITY;
    this.syncDue = true;
  }

  private flush(): void {
    const now = performance.now();
    const upTo = this.source.stepCount();
    const recorded = this.source.takeEvents();
    const overflow = recorded.length > MAX_PLAY_EVENTS;
    if (overflow) {
      console.warn('versus.play_events_dropped', { upTo, length: recorded.length, limit: MAX_PLAY_EVENTS });
      this.syncDue = true;
    }
    const events = overflow ? [] : recorded;
    const wantsSync = this.syncDue || now - this.lastSyncAt >= PLAY_SYNC_INTERVAL_MS;
    const withSync: PlayMessage = { type: 'play', upTo, events, sync: wantsSync ? this.source.sync() : null };
    const message = this.fitted(withSync);
    if (!this.send(message)) {
      this.syncDue = true;
      return;
    }
    if (message.sync !== null) {
      this.lastSyncAt = now;
      this.syncDue = false;
    }
  }

  private fitted(message: PlayMessage): PlayMessage {
    if (message.sync === null || JSON.stringify(message).length <= MAX_PLAY_MESSAGE_CHARS) {
      return message;
    }
    console.warn('versus.play_sync_too_large', { upTo: message.upTo, blobs: message.sync.blobs.length });
    return { ...message, sync: null };
  }
}
