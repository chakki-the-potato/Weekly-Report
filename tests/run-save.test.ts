import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Blob } from '../src/game/blob';
import type { GameListener } from '../src/game/game';
import { clearRun, loadRuns, parseSavedRun, type RunStart } from '../src/solo/run-save';
import { SoloRun } from '../src/solo/solo-run';

const TICKET = 'payload.signature';
const FRESH: RunStart = { seed: 20261223, target: 52000, ticket: null, sync: null };
const OWN: RunStart = { seed: 77, target: null, ticket: null, sync: null };
const SILENT: GameListener = { scoreChanged: () => undefined, finished: () => undefined };
const DROP_XS: readonly number[] = [60, 420, 240, 90, 400, 250, 130, 350];
const FALL_STEPS = 180;
const MID_AIR_STEPS = 40;

function play(run: SoloRun, xs: readonly number[]): void {
  for (const x of xs) {
    run.game.grabAt(x, 400);
    run.releaseGrab();
    run.game.advance(FALL_STEPS);
  }
}

/** Leaves the run stored with a piece still in the air that goes on to merge without the player. */
function saveBeforeMerge(run: SoloRun): void {
  for (let drop = 0; drop < 20; drop += 1) {
    run.game.grabAt(60, 400);
    run.releaseGrab();
    run.game.advance(MID_AIR_STEPS);
    run.save(TICKET);
    const scoreAtSave = run.game.currentScore;
    run.game.advance(FALL_STEPS);
    if (run.game.currentScore > scoreAtSave) {
      return;
    }
  }
  throw new Error('No piece merged after a save.');
}

function shape(run: SoloRun): string[] {
  return run.game.blobs.map((blob: Blob) => `${blob.level}@${blob.x.toFixed(3)},${blob.y.toFixed(3)}:${blob.mode}`);
}

function reload(run: SoloRun): SoloRun {
  const saved = parseSavedRun(JSON.stringify(run.toSave(TICKET)));
  if (saved === null) {
    throw new Error('The saved run could not be read back.');
  }
  return new SoloRun(saved, SILENT);
}

describe('saved solo run', () => {
  it('continues exactly like the run that was never interrupted', () => {
    const original = new SoloRun(FRESH, SILENT);
    play(original, DROP_XS);
    const resumed = reload(original);
    play(original, DROP_XS);
    play(resumed, DROP_XS);
    expect(original.game.currentScore).toBeGreaterThan(0);
    expect(resumed.game.currentScore).toBe(original.game.currentScore);
    expect(shape(resumed)).toEqual(shape(original));
    expect(resumed.target).toBe(52000);
  });

  it('puts a piece held at save time back in the tray', () => {
    const run = new SoloRun(FRESH, SILENT);
    run.game.grabAt(100, 400);
    run.game.advance(10);
    const resumed = reload(run);
    expect(resumed.game.grabbedId).toBeNull();
    expect(resumed.game.blobs.every((blob: Blob) => blob.mode === 'held')).toBe(true);
    expect(resumed.game.grabAt(100, 400)).toBe(true);
  });

  it('gives the same pieces for the same seed', () => {
    const levels = (run: SoloRun): number[] => run.game.blobs.map((blob: Blob) => blob.level);
    const first = new SoloRun(FRESH, SILENT);
    const second = new SoloRun(FRESH, SILENT);
    play(first, DROP_XS);
    play(second, DROP_XS);
    expect(levels(first)).toEqual(levels(second));
  });

  it('refuses a broken or finished save', () => {
    const run = new SoloRun(FRESH, SILENT);
    const saved = run.toSave(null);
    expect(parseSavedRun('not json')).toBeNull();
    expect(parseSavedRun('{}')).toBeNull();
    expect(parseSavedRun(JSON.stringify({ ...saved, seed: 'x' }))).toBeNull();
    expect(parseSavedRun(JSON.stringify({ ...saved, target: 'high' }))).toBeNull();
    expect(parseSavedRun(JSON.stringify({ ...saved, ticket: 3 }))).toBeNull();
    expect(parseSavedRun(JSON.stringify({ ...saved, sync: { ...saved.sync, finished: true } }))).toBeNull();
    expect(parseSavedRun(JSON.stringify(saved))?.ticket).toBeNull();
  });
});

describe('stored solo runs', () => {
  const store = new Map<string, string>();
  let isFull = false;

  beforeEach(() => {
    store.clear();
    isFull = false;
    vi.stubGlobal('localStorage', {
      getItem: (name: string): string | null => store.get(name) ?? null,
      setItem: (name: string, value: string): void => {
        if (isFull) {
          throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
        }
        store.set(name, value);
      },
      removeItem: (name: string): void => {
        store.delete(name);
      },
    });
  });

  it('keeps the run left for later while a challenge is played, saved and finished', () => {
    const own = new SoloRun(OWN, SILENT);
    play(own, [60]);
    expect(own.save(TICKET)).toBe(true);
    const attempt = new SoloRun(FRESH, SILENT);
    play(attempt, [60, 420]);
    expect(attempt.save(TICKET)).toBe(true);
    expect(loadRuns().own?.seed).toBe(OWN.seed);
    expect(loadRuns().challenge?.seed).toBe(FRESH.seed);
    clearRun(attempt.result);
    expect(loadRuns().challenge).toBeNull();
    expect(loadRuns().own?.sync.nextId).toBe(own.toSave(TICKET).sync.nextId);
  });

  it('does not let an idle tab undo what another tab played on or finished', () => {
    const left = new SoloRun(OWN, SILENT);
    saveBeforeMerge(left);
    const saved = loadRuns().own;
    if (saved === null) {
      throw new Error('The run was not stored.');
    }
    const continued = new SoloRun(saved, SILENT);
    play(continued, [420, 240]);
    continued.save(TICKET);
    expect(left.toSave(TICKET).sync.nextId).toBeGreaterThan(saved.sync.nextId);
    expect(left.save(TICKET)).toBe(true);
    expect(loadRuns().own?.sync.nextId).toBe(continued.toSave(TICKET).sync.nextId);
    clearRun(continued.result);
    left.save(TICKET);
    expect(loadRuns().own).toBeNull();
  });

  it('stores the score the player last saw, even when it rose without another drop', () => {
    const run = new SoloRun(OWN, SILENT);
    saveBeforeMerge(run);
    expect(loadRuns().own?.sync.score).toBeLessThan(run.game.currentScore);
    run.save(TICKET);
    expect(loadRuns().own?.sync.score).toBe(run.game.currentScore);
  });

  it('stores what happens after a resume before the player drops anything', () => {
    saveBeforeMerge(new SoloRun(OWN, SILENT));
    const saved = loadRuns().own;
    if (saved === null) {
      throw new Error('The run was not stored.');
    }
    const resumed = new SoloRun(saved, SILENT);
    resumed.game.advance(FALL_STEPS);
    expect(resumed.game.currentScore).toBeGreaterThan(saved.sync.score);
    resumed.save(TICKET);
    expect(loadRuns().own?.sync.score).toBe(resumed.game.currentScore);
  });

  it('stores a run the player goes on with, whatever another tab stored meanwhile', () => {
    const run = new SoloRun(OWN, SILENT);
    play(run, [60]);
    run.save(TICKET);
    clearRun(run.result);
    play(run, [420]);
    run.save(TICKET);
    expect(loadRuns().own?.sync.nextId).toBe(run.toSave(TICKET).sync.nextId);
  });

  it('clears only the run that ended', () => {
    const kept = new SoloRun(OWN, SILENT);
    play(kept, [60]);
    kept.save(TICKET);
    clearRun({ seed: OWN.seed + 1, target: null });
    expect(loadRuns().own?.seed).toBe(OWN.seed);
  });

  it('says so when the browser has no room, and stores the run once there is', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const run = new SoloRun(OWN, SILENT);
    play(run, [60]);
    isFull = true;
    expect(run.save(TICKET)).toBe(false);
    expect(warn).toHaveBeenCalledOnce();
    isFull = false;
    expect(run.save(TICKET)).toBe(true);
    expect(loadRuns().own?.ticket).toBe(TICKET);
    warn.mockRestore();
  });
});

describe('finishing a solo run early', () => {
  it('reports the score once and refuses further drops', () => {
    const finals: number[] = [];
    const run = new SoloRun(FRESH, { scoreChanged: () => undefined, finished: (score: number) => finals.push(score) });
    play(run, DROP_XS);
    run.game.finish();
    run.game.finish();
    expect(finals).toEqual([run.game.currentScore]);
    expect(run.game.grabAt(100, 400)).toBe(false);
  });
});
