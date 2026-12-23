import type { RunStart } from '../solo/run-save';
import type { RunResult } from '../solo/solo-run';
import { readChallenge, withoutChallenge, type Challenge } from './challenge-link';
import { isAttemptAt, newRun, runAfter } from './challenge-runs';

export class ActiveChallenge {
  private active: Challenge | null = readChallenge(window.location.search);

  get current(): Challenge | null {
    return this.active;
  }

  newRun(): RunStart {
    return newRun(this.active);
  }

  runAfter(last: RunResult): RunStart {
    return runAfter(last, this.active);
  }

  settle(run: RunResult): void {
    if (this.active === null || !isAttemptAt(this.active, run) || run.score <= this.active.score) {
      return;
    }
    this.active = null;
    const { pathname, search, hash } = window.location;
    history.replaceState(history.state, '', `${pathname}${withoutChallenge(search)}${hash}`);
  }
}
