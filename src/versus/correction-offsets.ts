import type { Blob } from '../game/blob';

export const CORRECTION_MS = 400;

const EASE_POWER = 3;

interface Offset {
  readonly x: number;
  readonly y: number;
  readonly rim: Float32Array | null;
}

export interface OffsetPoint {
  readonly x: number;
  readonly y: number;
}

const ZERO: OffsetPoint = { x: 0, y: 0 };

function rimDelta(from: Blob, to: Blob): Float32Array | null {
  if (from.level !== to.level) {
    return null;
  }
  const delta = new Float32Array(to.rim.length);
  for (let index = 0; index < delta.length; index += 1) {
    delta[index] = from.rim[index] - to.rim[index];
  }
  return delta;
}

function blendRim(rim: Float32Array, delta: Float32Array, remaining: number): Float32Array {
  const blended = new Float32Array(rim.length);
  for (let index = 0; index < rim.length; index += 1) {
    blended[index] = rim[index] + delta[index] * remaining;
  }
  return blended;
}

export class CorrectionOffsets {
  private offsets: Map<number, Offset> = new Map<number, Offset>();
  private elapsedMs = CORRECTION_MS;

  capture(rendered: readonly Blob[], adopted: readonly Blob[]): void {
    const before = new Map<number, Blob>(rendered.map((blob: Blob) => [blob.id, blob]));
    const next = new Map<number, Offset>();
    for (const blob of adopted) {
      const old = before.get(blob.id);
      if (old !== undefined) {
        next.set(blob.id, { x: old.x - blob.x, y: old.y - blob.y, rim: rimDelta(old, blob) });
      }
    }
    this.offsets = next;
    this.elapsedMs = 0;
  }

  clear(): void {
    this.offsets.clear();
    this.elapsedMs = CORRECTION_MS;
  }

  advance(ms: number): void {
    this.elapsedMs = Math.min(this.elapsedMs + ms, CORRECTION_MS);
    if (this.elapsedMs >= CORRECTION_MS) {
      this.offsets.clear();
    }
  }

  get isSettled(): boolean {
    return this.offsets.size === 0;
  }

  offsetOf(id: number): OffsetPoint {
    const offset = this.offsets.get(id);
    if (offset === undefined) {
      return ZERO;
    }
    const remaining = this.remaining();
    return { x: offset.x * remaining, y: offset.y * remaining };
  }

  apply(blobs: readonly Blob[]): readonly Blob[] {
    if (this.offsets.size === 0) {
      return blobs;
    }
    const remaining = this.remaining();
    return blobs.map((blob: Blob): Blob => {
      const offset = this.offsets.get(blob.id);
      if (offset === undefined) {
        return blob;
      }
      return {
        ...blob,
        x: blob.x + offset.x * remaining,
        y: blob.y + offset.y * remaining,
        rim: offset.rim === null ? blob.rim : blendRim(blob.rim, offset.rim, remaining),
      };
    });
  }

  private remaining(): number {
    const progress = this.elapsedMs / CORRECTION_MS;
    return (1 - progress) ** EASE_POWER;
  }
}
