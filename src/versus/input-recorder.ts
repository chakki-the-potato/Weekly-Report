import type { PointerTarget } from '../input/pointer-controller';

export const PLAY_OP = {
  grab: 1,
  move: 2,
  release: 3,
  junk: 4,
} as const;

export type PlayOp = (typeof PLAY_OP)[keyof typeof PLAY_OP];

const ARGS_BY_OP: Readonly<Record<PlayOp, number>> = {
  [PLAY_OP.grab]: 3,
  [PLAY_OP.move]: 2,
  [PLAY_OP.release]: 0,
  [PLAY_OP.junk]: 2,
};

const HEADER_LENGTH = 2;
const GRAB_OK = 1;
const GRAB_MISSED = 0;

export interface PlayEvent {
  readonly op: PlayOp;
  readonly step: number;
  readonly args: readonly number[];
}

export interface RecordableGame extends PointerTarget {
  readonly stepCount: number;
  dropJunk(level: number, x: number): void;
}

function isPlayOp(value: number): value is PlayOp {
  return Object.values(PLAY_OP).some((op: PlayOp) => op === value);
}

export function decodePlayEvents(flat: readonly number[]): PlayEvent[] | null {
  const events: PlayEvent[] = [];
  let index = 0;
  while (index < flat.length) {
    const op = flat[index];
    const step = flat[index + 1];
    if (!isPlayOp(op) || !Number.isInteger(step) || step < 0) {
      return null;
    }
    const end = index + HEADER_LENGTH + ARGS_BY_OP[op];
    if (end > flat.length) {
      return null;
    }
    events.push({ op, step, args: flat.slice(index + HEADER_LENGTH, end) });
    index = end;
  }
  return events;
}

export function grabSucceeded(event: PlayEvent): boolean {
  return event.args[2] === GRAB_OK;
}

export class InputRecorder implements PointerTarget {
  private events: number[] = [];
  private lastMoveAt: number | null = null;

  constructor(private readonly game: RecordableGame) {}

  grabAt(x: number, y: number): boolean {
    const ok = this.game.grabAt(x, y);
    this.push(PLAY_OP.grab, [x, y, ok ? GRAB_OK : GRAB_MISSED]);
    return ok;
  }

  moveGrab(x: number, y: number): void {
    this.game.moveGrab(x, y);
    const step = this.game.stepCount;
    const at = this.lastMoveAt;
    if (at !== null && this.events[at + 1] === step) {
      this.events[at + HEADER_LENGTH] = x;
      this.events[at + HEADER_LENGTH + 1] = y;
      return;
    }
    this.push(PLAY_OP.move, [x, y]);
    this.lastMoveAt = this.events.length - HEADER_LENGTH - ARGS_BY_OP[PLAY_OP.move];
  }

  releaseGrab(): void {
    this.game.releaseGrab();
    this.push(PLAY_OP.release, []);
  }

  dropJunk(level: number, x: number): void {
    this.game.dropJunk(level, x);
    this.push(PLAY_OP.junk, [level, x]);
  }

  take(): number[] {
    const taken = this.events;
    this.events = [];
    this.lastMoveAt = null;
    return taken;
  }

  private push(op: PlayOp, args: readonly number[]): void {
    this.events.push(op, this.game.stepCount, ...args);
    this.lastMoveAt = null;
  }
}
