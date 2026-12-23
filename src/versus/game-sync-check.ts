import { RIM_POINTS, type BlobSync } from '../game/blob';
import type { GameSync } from '../game/game';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isRim(value: unknown): value is readonly number[] {
  return Array.isArray(value) && value.length === RIM_POINTS && value.every(isFiniteNumber);
}

function isBlobSync(value: unknown): value is BlobSync {
  return (
    isRecord(value) &&
    Number.isInteger(value.id) &&
    Number.isInteger(value.level) &&
    (value.level as number) >= 1 &&
    (value.kind === 'fruit' || value.kind === 'junk') &&
    typeof value.attack === 'boolean' &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.prevX) &&
    isFiniteNumber(value.prevY) &&
    isFiniteNumber(value.targetX) &&
    isFiniteNumber(value.targetY) &&
    (value.mode === 'free' || value.mode === 'held' || value.mode === 'grabbed') &&
    (value.slot === null || Number.isInteger(value.slot)) &&
    isFiniteNumber(value.age) &&
    isFiniteNumber(value.overflow) &&
    isRim(value.rim) &&
    isRim(value.rimVelocity)
  );
}

export function isGameSync(value: unknown): value is GameSync {
  return (
    isRecord(value) &&
    Number.isInteger(value.step) &&
    (value.step as number) >= 0 &&
    isFiniteNumber(value.score) &&
    isFiniteNumber(value.elapsed) &&
    Number.isInteger(value.nextId) &&
    Number.isInteger(value.rngState) &&
    (value.grabbedId === null || Number.isInteger(value.grabbedId)) &&
    isFiniteNumber(value.pointerX) &&
    isFiniteNumber(value.pointerY) &&
    typeof value.finished === 'boolean' &&
    (value.releasing === undefined || typeof value.releasing === 'boolean') &&
    Array.isArray(value.blobs) &&
    value.blobs.every(isBlobSync)
  );
}
