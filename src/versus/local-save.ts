import type { GameSync } from '../game/game';
import { isGameSync } from './game-sync-check';

const SAVE_KEY = 'weekly-report.versus.save';

interface SavedMatch {
  readonly code: string;
  readonly seed: number;
  readonly sync: GameSync;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function saveMatch(code: string, seed: number, sync: GameSync): void {
  const saved: SavedMatch = { code, seed, sync };
  try {
    sessionStorage.setItem(SAVE_KEY, JSON.stringify(saved));
  } catch (error) {
    if (!(error instanceof DOMException)) {
      throw error;
    }
    console.warn('versus.save_failed', { code, seed, reason: error.name, detail: error.message });
  }
}

export function loadMatch(code: string, seed: number): GameSync | null {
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
  if (!isRecord(parsed) || parsed.code !== code || parsed.seed !== seed || !isGameSync(parsed.sync)) {
    return null;
  }
  return parsed.sync;
}

export function clearMatch(): void {
  sessionStorage.removeItem(SAVE_KEY);
}
