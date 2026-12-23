import { BOARD } from '../game/board';
import { Game, type GameListener } from '../game/game';
import { SeededRandom } from '../versus/seeded-random';
import {
  isStillStored,
  parkGrabbed,
  saveRun,
  type RunIdentity,
  type RunStart,
  type SavedRun,
} from './run-save';

export interface RunResult extends RunIdentity {
  readonly score: number;
}

export class SoloRun {
  readonly game: Game;
  readonly seed: number;
  readonly target: number | null;
  private readonly random: SeededRandom;
  private lastSave: SavedRun | null;
  private hasUnsavedDrop = false;

  constructor(start: RunStart, listener: GameListener) {
    this.seed = start.seed;
    this.target = start.target;
    this.random = new SeededRandom(start.sync?.rngState ?? start.seed);
    this.game = new Game(BOARD, () => this.random.next(), listener, start.sync === null ? {} : { sync: start.sync });
    this.lastSave = start.sync === null ? null : { ...start, sync: start.sync };
  }

  get result(): RunResult {
    return { seed: this.seed, target: this.target, score: this.game.currentScore };
  }

  releaseGrab(): void {
    this.game.releaseGrab();
    this.hasUnsavedDrop = true;
  }

  toSave(ticket: string | null): SavedRun {
    return { seed: this.seed, target: this.target, ticket, sync: parkGrabbed(this.game.sync(this.random.state)) };
  }

  /**
   * Stores the run so it can be resumed, and tells whether it is stored.
   * A tab nobody has played in since its last save leaves alone what another tab stored after it.
   */
  save(ticket: string | null): boolean {
    if (this.lastSave !== null && !this.hasUnsavedDrop && !isStillStored(this.lastSave)) {
      return true;
    }
    const run = this.toSave(ticket);
    if (!saveRun(run)) {
      return false;
    }
    this.lastSave = run;
    this.hasUnsavedDrop = false;
    return true;
  }
}
