import { describe, expect, it } from 'vitest';
import type { BlobSeed } from '../src/game/blob';
import { RivalMotion } from '../src/versus/rival-motion';

const DURATION_MS = 200;

function seed(id: number, level: number, x: number, y: number): BlobSeed {
  return { id, level, x, y, mode: 'free', slot: null, kind: 'fruit', attack: false };
}

describe('rival motion', () => {
  it('slides a known piece from its last place to the new one', () => {
    const motion = new RivalMotion(DURATION_MS);
    motion.update([seed(1, 2, 100, 100)], 0);
    motion.update([seed(1, 2, 100, 300)], 1000);
    expect(motion.blobsAt(1000)[0].y).toBe(100);
    expect(motion.blobsAt(1100)[0].y).toBe(200);
    expect(motion.blobsAt(1200)[0].y).toBe(300);
    expect(motion.isMoving(1100)).toBe(true);
    expect(motion.isMoving(1200)).toBe(false);
  });

  it('starts a new or merged piece at its new place', () => {
    const motion = new RivalMotion(DURATION_MS);
    motion.update([seed(1, 2, 100, 100)], 0);
    motion.update([seed(1, 3, 50, 400), seed(2, 1, 10, 10)], 1000);
    const blobs = motion.blobsAt(1000);
    expect(blobs.map((blob) => [blob.x, blob.y])).toEqual([
      [50, 400],
      [10, 10],
    ]);
  });

  it('continues from the in-between place when a new board arrives mid-slide', () => {
    const motion = new RivalMotion(DURATION_MS);
    motion.update([seed(1, 2, 0, 0)], 0);
    motion.update([seed(1, 2, 0, 200)], 1000);
    motion.update([seed(1, 2, 0, 400)], 1100);
    expect(motion.blobsAt(1100)[0].y).toBe(100);
    expect(motion.blobsAt(1300)[0].y).toBe(400);
  });
});
