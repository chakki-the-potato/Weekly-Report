import { createBlob, type Blob, type BlobSeed } from '../game/blob';

interface Track {
  readonly seed: BlobSeed;
  readonly fromX: number;
  readonly fromY: number;
}

export class RivalMotion {
  private tracks: readonly Track[] = [];
  private startedAt = 0;

  constructor(private readonly durationMs: number) {}

  update(seeds: readonly BlobSeed[], now: number): void {
    const current = new Map<number, Blob>(this.blobsAt(now).map((blob: Blob) => [blob.id, blob]));
    this.tracks = seeds.map((seed: BlobSeed): Track => {
      const previous = current.get(seed.id);
      const continues = previous !== undefined && previous.level === seed.level && previous.kind === seed.kind;
      return {
        seed,
        fromX: continues ? previous.x : seed.x,
        fromY: continues ? previous.y : seed.y,
      };
    });
    this.startedAt = now;
  }

  clear(): void {
    this.tracks = [];
  }

  isMoving(now: number): boolean {
    return now - this.startedAt < this.durationMs;
  }

  blobsAt(now: number): Blob[] {
    const progress = Math.min(Math.max((now - this.startedAt) / this.durationMs, 0), 1);
    return this.tracks.map((track: Track) =>
      createBlob({
        ...track.seed,
        x: track.fromX + (track.seed.x - track.fromX) * progress,
        y: track.fromY + (track.seed.y - track.fromY) * progress,
      }),
    );
  }
}
