import type { BlobSeed } from '../game/blob';
import type { GameSnapshot } from '../game/game';

const SAVE_KEY = 'weekly-report.versus.save';

interface SavedMatch {
  readonly code: string;
  readonly seed: number;
  readonly snapshot: GameSnapshot;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isBlobSeed(value: unknown): value is BlobSeed {
  return (
    isRecord(value) &&
    isFiniteNumber(value.id) &&
    isFiniteNumber(value.level) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    (value.mode === 'free' || value.mode === 'held') &&
    (value.slot === null || isFiniteNumber(value.slot))
  );
}

function isSnapshot(value: unknown): value is GameSnapshot {
  return (
    isRecord(value) &&
    isFiniteNumber(value.score) &&
    isFiniteNumber(value.elapsed) &&
    Array.isArray(value.blobs) &&
    value.blobs.every(isBlobSeed)
  );
}

export function saveMatch(code: string, seed: number, snapshot: GameSnapshot): void {
  const saved: SavedMatch = { code, seed, snapshot };
  try {
    sessionStorage.setItem(SAVE_KEY, JSON.stringify(saved));
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
    console.warn('versus.save_failed', { code, seed, reason: error.name, detail: error.message });
  }
}

export function loadMatch(code: string, seed: number): GameSnapshot | null {
  const raw = sessionStorage.getItem(SAVE_KEY);
  if (raw === null) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    if (error instanceof SyntaxError) {
      console.warn('versus.save_unreadable', { code, seed, detail: error.message });
      return null;
    }
    throw error;
  }
  if (!isRecord(parsed) || parsed.code !== code || parsed.seed !== seed || !isSnapshot(parsed.snapshot)) {
    return null;
  }
  return parsed.snapshot;
}

export function clearMatch(): void {
  sessionStorage.removeItem(SAVE_KEY);
}
