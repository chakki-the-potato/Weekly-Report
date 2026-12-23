import { describe, expect, it } from 'vitest';
import type { SavedRun } from '../src/solo/run-save';
import { SoloRun } from '../src/solo/solo-run';
import type { Challenge } from '../src/ui/challenge-link';
import { isAttemptAt, newRun, runAfter, runToResume } from '../src/ui/challenge-runs';

const SEEDED: Challenge = { score: 1200, seed: 99 };
const UNSEEDED: Challenge = { score: 1200, seed: null };

function saved(seed: number, target: number | null): SavedRun {
  const run = new SoloRun({ seed, target, ticket: null, sync: null }, { scoreChanged: () => undefined, finished: () => undefined });
  return run.toSave(null);
}

describe('challenge attempts', () => {
  it('belong to the challenge only with its score and its fruit order', () => {
    expect(isAttemptAt(SEEDED, { seed: 99, target: 1200 })).toBe(true);
    expect(isAttemptAt(SEEDED, { seed: 98, target: 1200 })).toBe(false);
    expect(isAttemptAt(SEEDED, { seed: 99, target: null })).toBe(false);
    expect(isAttemptAt(UNSEEDED, { seed: 5, target: 1200 })).toBe(true);
    expect(isAttemptAt(UNSEEDED, { seed: 5, target: 900 })).toBe(false);
  });

  it('start with the goal and the order of the challenge', () => {
    expect(newRun(SEEDED)).toEqual({ seed: 99, target: 1200, ticket: null, sync: null });
    expect(newRun(UNSEEDED).target).toBe(1200);
    expect(newRun(null).target).toBeNull();
  });
});

describe('playing again', () => {
  it('repeats a lost challenge even when its link is no longer open', () => {
    expect(runAfter({ seed: 99, target: 1200, score: 1200 }, null)).toEqual(newRun(SEEDED));
  });

  it('starts a new run after a won challenge or a run of one\'s own', () => {
    expect(runAfter({ seed: 99, target: 1200, score: 1201 }, null).target).toBeNull();
    expect(runAfter({ seed: 7, target: null, score: 300 }, null).target).toBeNull();
    expect(runAfter({ seed: 7, target: null, score: 300 }, SEEDED)).toEqual(newRun(SEEDED));
  });
});

describe('the run offered on the start screen', () => {
  const own = saved(7, null);
  const attempt = saved(99, 1200);

  it('is the attempt while its challenge is open, and the player\'s own run otherwise', () => {
    expect(runToResume({ own, challenge: attempt }, SEEDED)).toBe(attempt);
    expect(runToResume({ own, challenge: attempt }, { score: 5000, seed: 3 })).toBe(own);
    expect(runToResume({ own, challenge: attempt }, null)).toBe(own);
  });

  it('falls to an attempt left behind when there is no run of the player\'s own', () => {
    expect(runToResume({ own: null, challenge: attempt }, null)).toBe(attempt);
    expect(runToResume({ own: null, challenge: attempt }, { score: 5000, seed: 3 })).toBeNull();
    expect(runToResume({ own: null, challenge: null }, null)).toBeNull();
  });
});
