import type { RunIdentity, RunStart, SavedRun, SavedRuns } from '../solo/run-save';
import { createRunSeed } from '../solo/run-seed';
import type { RunResult } from '../solo/solo-run';
import type { Challenge } from './challenge-link';

function freshRun(seed: number, target: number | null): RunStart {
  return { seed, target, ticket: null, sync: null };
}

export function isAttemptAt(challenge: Challenge, run: RunIdentity): boolean {
  return run.target === challenge.score && (challenge.seed === null || challenge.seed === run.seed);
}

export function newRun(active: Challenge | null): RunStart {
  return freshRun(active?.seed ?? createRunSeed(), active?.score ?? null);
}

/** A lost challenge is played again with the same fruit. After any other run a new one starts. */
export function runAfter(last: RunResult, active: Challenge | null): RunStart {
  return last.target !== null && last.score <= last.target ? freshRun(last.seed, last.target) : newRun(active);
}

/** While a challenge is open only an attempt at it comes before the player's own run. */
export function runToResume(saved: SavedRuns, active: Challenge | null): SavedRun | null {
  const { own, challenge } = saved;
  if (active === null) {
    return own ?? challenge;
  }
  return challenge !== null && isAttemptAt(active, challenge) ? challenge : own;
}
