import { radiusOf } from './levels';

export const RIM_POINTS = 28;

export type BlobMode = 'free' | 'held' | 'grabbed';
export type BlobKind = 'fruit' | 'junk';

export interface Blob {
  readonly id: number;
  readonly level: number;
  readonly kind: BlobKind;
  readonly attack: boolean;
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
  readonly kind?: BlobKind;
  readonly attack?: boolean;
  readonly prevX?: number;
  readonly prevY?: number;
  readonly age?: number;
}

export function createBlob(seed: BlobSeed): Blob {
  const radius = radiusOf(seed.level);
  return {
    id: seed.id,
    level: seed.level,
    kind: seed.kind ?? 'fruit',
    attack: seed.attack ?? false,
    radius,
    x: seed.x,
    y: seed.y,
    prevX: seed.prevX ?? seed.x,
    prevY: seed.prevY ?? seed.y,
    targetX: seed.x,
    targetY: seed.y,
    mode: seed.mode,
    slot: seed.slot,
    age: seed.age ?? 0,
    overflow: 0,
    rim: new Float32Array(RIM_POINTS).fill(radius),
    rimVelocity: new Float32Array(RIM_POINTS),
  };
}

export interface BlobSync {
  readonly id: number;
  readonly level: number;
  readonly kind: BlobKind;
  readonly attack: boolean;
  readonly x: number;
  readonly y: number;
  readonly prevX: number;
  readonly prevY: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly mode: BlobMode;
  readonly slot: number | null;
  readonly age: number;
  readonly overflow: number;
  readonly rim: readonly number[];
  readonly rimVelocity: readonly number[];
}

const FLOAT32_MIN_DIGITS = 6;
const FLOAT32_MAX_DIGITS = 9;

function compactFloat32(value: number): number {
  for (let digits = FLOAT32_MIN_DIGITS; digits < FLOAT32_MAX_DIGITS; digits += 1) {
    const candidate = Number(value.toPrecision(digits));
    if (Math.fround(candidate) === value) {
      return candidate;
    }
  }
  return Number(value.toPrecision(FLOAT32_MAX_DIGITS));
}

export function blobToSync(blob: Blob): BlobSync {
  return {
    id: blob.id,
    level: blob.level,
    kind: blob.kind,
    attack: blob.attack,
    x: blob.x,
    y: blob.y,
    prevX: blob.prevX,
    prevY: blob.prevY,
    targetX: blob.targetX,
    targetY: blob.targetY,
    mode: blob.mode,
    slot: blob.slot,
    age: blob.age,
    overflow: blob.overflow,
    rim: Array.from(blob.rim, compactFloat32),
    rimVelocity: Array.from(blob.rimVelocity, compactFloat32),
  };
}

export function blobFromSync(sync: BlobSync): Blob {
  const blob = createBlob({
    id: sync.id,
    level: sync.level,
    x: sync.x,
    y: sync.y,
    mode: sync.mode,
    slot: sync.slot,
    kind: sync.kind,
    attack: sync.attack,
    prevX: sync.prevX,
    prevY: sync.prevY,
    age: sync.age,
  });
  blob.targetX = sync.targetX;
  blob.targetY = sync.targetY;
  blob.overflow = sync.overflow;
  blob.rim.set(sync.rim);
  blob.rimVelocity.set(sync.rimVelocity);
  return blob;
}
