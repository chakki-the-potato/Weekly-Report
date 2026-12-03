import { attackChanceAt } from '../game/attack-rate';
import type { Blob } from '../game/blob';
import type { Bounds } from '../game/board';
import { FIXED_STEP, Game, type GameSync, type MergeEvent } from '../game/game';
import { CorrectionOffsets, type OffsetPoint } from './correction-offsets';
import { isGameSync } from './game-sync-check';
import { PLAY_OP, decodePlayEvents, grabSucceeded, type PlayEvent } from './input-recorder';
import type { PlayMessage } from './protocol';
import { SeededRandom } from './seeded-random';

const MILLISECONDS = 1000;
const STEPS_PER_SECOND = 1 / FIXED_STEP;
const BUFFER_STEPS = 24;
const CATCH_UP_LAG_STEPS = 60;
const CATCH_UP_RATE = 1.25;
const JUMP_LAG_STEPS = 240;
const MAX_FRAME_MS = 100;
const DRAIN_AFTER_MS = 400;

export type ReplayPlay = Omit<PlayMessage, 'type'>;

interface QueuedEvent {
  readonly message: number;
  readonly event: PlayEvent;
}

interface QueuedSync {
  readonly message: number;
  readonly sync: GameSync;
}

export interface ReplicaListener {
  merged?(event: MergeEvent): void;
}

export class RivalReplica {
  private random: SeededRandom = new SeededRandom(0);
  private game: Game;
  private events: QueuedEvent[] = [];
  private syncs: QueuedSync[] = [];
  private messageCount = 0;
  private upTo = 0;
  private budget = 0;
  private quietMs = 0;
  private buffering = true;
  private hasState = true;
  private readonly offsets: CorrectionOffsets = new CorrectionOffsets();

  constructor(
    private readonly bounds: Bounds,
    seed: number,
    private readonly listener: ReplicaListener = {},
  ) {
    this.game = this.freshGame(seed);
  }

  reset(seed: number, fresh: boolean): void {
    this.game = this.freshGame(seed);
    this.events = [];
    this.syncs = [];
    this.messageCount = 0;
    this.upTo = 0;
    this.budget = 0;
    this.quietMs = 0;
    this.buffering = true;
    this.hasState = fresh;
    this.offsets.clear();
  }

  receive(play: ReplayPlay): void {
    const events = decodePlayEvents(play.events);
    if (events === null || !Number.isInteger(play.upTo) || play.upTo < 0) {
      console.warn('versus.replay_bad_play', { upTo: play.upTo, length: play.events.length });
      return;
    }
    if (play.sync !== null && !isGameSync(play.sync)) {
      console.warn('versus.replay_bad_sync', { upTo: play.upTo });
      return;
    }
    this.messageCount += 1;
    const message = this.messageCount;
    for (const event of events) {
      this.events.push({ message, event });
    }
    if (play.sync !== null) {
      this.syncs.push({ message, sync: play.sync });
    }
    this.upTo = play.upTo;
    this.quietMs = 0;
  }

  frame(elapsedMs: number): void {
    const ms = Math.min(Math.max(elapsedMs, 0), MAX_FRAME_MS);
    this.offsets.advance(ms);
    this.quietMs += ms;
    if (!this.hasState) {
      const latest = this.syncs.at(-1);
      if (latest === undefined) {
        return;
      }
      this.adopt(latest, false);
    }
    this.correctOutOfReach();
    this.applyDue();
    const lag = this.upTo - this.game.stepCount;
    if (this.buffering) {
      if (lag < BUFFER_STEPS && this.quietMs < DRAIN_AFTER_MS) {
        return;
      }
      this.buffering = false;
      this.budget = 0;
    }
    const rate = lag > CATCH_UP_LAG_STEPS ? CATCH_UP_RATE : 1;
    this.budget += (ms / MILLISECONDS) * STEPS_PER_SECOND * rate;
    const steps = Math.min(Math.floor(this.budget), lag);
    this.budget -= steps;
    this.stepTo(this.game.stepCount + steps);
    if (this.game.stepCount >= this.upTo) {
      this.buffering = true;
      this.budget = 0;
    }
  }

  get stepCount(): number {
    return this.game.stepCount;
  }

  get score(): number {
    return this.game.currentScore;
  }

  get isIdle(): boolean {
    return this.offsets.isSettled && (!this.hasState || this.game.stepCount >= this.upTo || this.game.finished);
  }

  get blobs(): readonly Blob[] {
    return this.hasState ? this.offsets.apply(this.game.blobs) : [];
  }

  get simulatedBlobs(): readonly Blob[] {
    return this.hasState ? this.game.blobs : [];
  }

  get grabbedId(): number | null {
    return this.hasState ? this.game.grabbedId : null;
  }

  offsetOf(id: number): OffsetPoint {
    return this.offsets.offsetOf(id);
  }

  private freshGame(seed: number): Game {
    this.random = new SeededRandom(seed);
    const random = this.random;
    return new Game(
      this.bounds,
      () => random.next(),
      {
        scoreChanged: () => undefined,
        finished: () => undefined,
        merged: (event: MergeEvent) => this.listener.merged?.(event),
      },
      { attackChance: attackChanceAt },
    );
  }

  private correctOutOfReach(): void {
    const current = this.game.stepCount;
    const past = this.syncs.filter((queued: QueuedSync) => queued.sync.step < current).at(-1);
    if (past !== undefined) {
      const target = Math.min(current, this.upTo);
      this.adopt(past, true);
      this.stepTo(target);
      return;
    }
    const latest = this.syncs.at(-1);
    const stuck = this.game.finished && current < this.upTo;
    if (latest !== undefined && (stuck || this.upTo - current > JUMP_LAG_STEPS)) {
      this.adopt(latest, true);
    }
  }

  private stepTo(target: number): void {
    while (this.game.stepCount < target) {
      this.applyDue();
      if (this.game.advance(1) === 0) {
        break;
      }
    }
    this.applyDue();
  }

  private applyDue(): void {
    const step = this.game.stepCount;
    const due = this.syncs.find((queued: QueuedSync) => queued.sync.step === step);
    if (due !== undefined) {
      this.adopt(due, true);
    }
    while (this.events.length > 0 && this.events[0].event.step <= step) {
      const queued = this.events.shift() as QueuedEvent;
      if (queued.event.step < step) {
        console.warn('versus.replay_stale_event', { op: queued.event.op, step: queued.event.step, at: step });
        continue;
      }
      this.apply(queued.event);
    }
  }

  private apply(event: PlayEvent): void {
    const [first, second] = event.args;
    switch (event.op) {
      case PLAY_OP.grab: {
        const ok = this.game.grabAt(first, second);
        if (ok !== grabSucceeded(event)) {
          console.warn('versus.replay_grab_mismatch', { step: event.step, expected: grabSucceeded(event), actual: ok });
        }
        break;
      }
      case PLAY_OP.move:
        this.game.moveGrab(first, second);
        break;
      case PLAY_OP.release:
        this.game.releaseGrab();
        break;
      case PLAY_OP.junk:
        this.game.dropJunk(first, second);
        break;
    }
  }

  private adopt(queued: QueuedSync, smooth: boolean): void {
    const before = smooth ? this.blobs : [];
    this.game.adopt(queued.sync);
    this.random.state = queued.sync.rngState;
    this.events = this.events.filter((event: QueuedEvent) => event.message > queued.message);
    this.syncs = this.syncs.filter((sync: QueuedSync) => sync.message > queued.message);
    if (smooth) {
      this.offsets.capture(before, this.game.blobs);
    } else {
      this.offsets.clear();
    }
    this.hasState = true;
  }
}
