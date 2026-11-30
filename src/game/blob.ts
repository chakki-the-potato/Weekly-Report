import { radiusOf } from './levels';

export const RIM_POINTS = 28;

export type BlobMode = 'free' | 'held' | 'grabbed';

export interface Blob {
  readonly id: number;
  readonly level: number;
  readonly radius: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  targetX: number;
  targetY: number;
  mode: BlobMode;
  slot: number | null;
  age: number;
  overflow: number;
  readonly rim: Float32Array;
  readonly rimVelocity: Float32Array;
}

export const RIM_COS: Float32Array = Float32Array.from(
  { length: RIM_POINTS },
  (_: unknown, index: number) => Math.cos((index / RIM_POINTS) * Math.PI * 2),
);

export const RIM_SIN: Float32Array = Float32Array.from(
  { length: RIM_POINTS },
  (_: unknown, index: number) => Math.sin((index / RIM_POINTS) * Math.PI * 2),
);

export function isReordering(first: Blob, second: Blob): boolean {
  if (first.slot === null || second.slot === null) {
    return false;
  }
  return (first.slot - second.slot) * (first.x - second.x) < 0;
}

const FRESH_DROP_SECONDS = 0.8;

export function collides(first: Blob, second: Blob): boolean {
  const firstFree = first.mode === 'free';
  if (firstFree === (second.mode === 'free')) {
    return true;
  }
  const dropped = firstFree ? first : second;
  return dropped.age < FRESH_DROP_SECONDS;
}

export interface BlobSeed {
  readonly id: number;
  readonly level: number;
  readonly x: number;
  readonly y: number;
  readonly mode: BlobMode;
  readonly slot: number | null;
}

export function createBlob(seed: BlobSeed): Blob {
  const radius = radiusOf(seed.level);
  return {
    id: seed.id,
    level: seed.level,
    radius,
    x: seed.x,
    y: seed.y,
    prevX: seed.x,
    prevY: seed.y,
    targetX: seed.x,
    targetY: seed.y,
    mode: seed.mode,
    slot: seed.slot,
    age: 0,
    overflow: 0,
    rim: new Float32Array(RIM_POINTS).fill(radius),
    rimVelocity: new Float32Array(RIM_POINTS),
  };
}
