import type { BlobSync } from '../game/blob';
import type { GameSync } from '../game/game';
import { tryStore } from '../settings/try-store';
import { isGameSync } from '../versus/game-sync-check';

const OWN_SLOT = 'weekly-report.run.v1';
const CHALLENGE_SLOT = 'weekly-report.run.challenge.v1';

export interface RunIdentity {
  readonly seed: number;
  readonly target: number | null;
}

export interface RunStart extends RunIdentity {
  readonly ticket: string | null;
  readonly sync: GameSync | null;
}

export interface SavedRun extends RunStart {
  readonly sync: GameSync;
}

export interface SavedRuns {
  readonly own: SavedRun | null;
  readonly challenge: SavedRun | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Puts a piece the player is still holding back in the tray, because no pointer holds it after a resume. */
export function parkGrabbed(sync: GameSync): GameSync {
  return {
    ...sync,
    grabbedId: null,
    releasing: false,
    blobs: sync.blobs.map((blob: BlobSync): BlobSync => (blob.mode === 'grabbed' ? { ...blob, mode: 'held' } : blob)),
  };
}

export function parseSavedRun(raw: string): SavedRun | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
  if (
    !isRecord(parsed) ||
    !Number.isInteger(parsed.seed) ||
    (parsed.target !== null && !Number.isInteger(parsed.target)) ||
    (parsed.ticket !== null && typeof parsed.ticket !== 'string') ||
    !isGameSync(parsed.sync) ||
    parsed.sync.finished
  ) {
    return null;
  }
  return {
    seed: parsed.seed as number,
    target: parsed.target as number | null,
    ticket: parsed.ticket,
    sync: parkGrabbed(parsed.sync),
  };
}

function slotOf(run: RunIdentity): string {
  return run.target === null ? OWN_SLOT : CHALLENGE_SLOT;
}

function readSlot(slot: string): SavedRun | null {
  const raw = localStorage.getItem(slot);
  if (raw === null) {
    return null;
  }
  const run = parseSavedRun(raw);
  if (run === null) {
    console.warn('run.save_unreadable', { slot, length: raw.length });
    localStorage.removeItem(slot);
  }
  return run;
}

/** A challenge has its own slot, so taking one never costs the player the run they left for later. */
export function saveRun(run: SavedRun): boolean {
  return tryStore(slotOf(run), JSON.stringify(run));
}

/** Whether storage still holds exactly this save, so no other tab has played on, ended or replaced the run. */
export function isStillStored(run: SavedRun): boolean {
  return localStorage.getItem(slotOf(run)) === JSON.stringify(run);
}

export function loadRuns(): SavedRuns {
  return { own: readSlot(OWN_SLOT), challenge: readSlot(CHALLENGE_SLOT) };
}

/** Removes the save of a run that has ended. Another run saved in the same slot stays. */
export function clearRun(run: RunIdentity): void {
  const slot = slotOf(run);
  if (readSlot(slot)?.seed === run.seed) {
    localStorage.removeItem(slot);
  }
}
