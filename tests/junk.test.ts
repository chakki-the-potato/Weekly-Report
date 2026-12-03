import { describe, expect, it } from 'vitest';
import { createBlob, type Blob, type BlobKind } from '../src/game/blob';
import { JUNK_TOUCH_GAP, shrinkJunkNear } from '../src/game/junk';
import { findMergePairs } from '../src/game/merge';
import { radiusOf } from '../src/game/levels';

function blobOf(id: number, level: number, x: number, y: number, kind: BlobKind): Blob {
  return createBlob({ id, level, x, y, mode: 'free', slot: null, kind });
}

describe('junk', () => {
  it('does not merge with same-level junk or fruit', () => {
    const junk = blobOf(1, 2, 100, 100, 'junk');
    expect(findMergePairs([junk, blobOf(2, 2, 100, 100, 'junk')])).toHaveLength(0);
    expect(findMergePairs([junk, blobOf(3, 2, 100, 100, 'fruit')])).toHaveLength(0);
    expect(findMergePairs([blobOf(4, 2, 100, 100, 'fruit'), blobOf(5, 2, 100, 100, 'fruit')])).toHaveLength(1);
  });

  it('shrinks touching junk one level and removes level-1 junk', () => {
    const merged = blobOf(1, 3, 100, 300, 'fruit');
    const reach = radiusOf(3) + radiusOf(2) + JUNK_TOUCH_GAP;
    const touching = blobOf(2, 2, 100 + reach - 1, 300, 'junk');
    const far = blobOf(3, 2, 100 + reach + 1, 300, 'junk');
    const small = blobOf(4, 1, 100, 300 - radiusOf(3) - radiusOf(1), 'junk');
    const result = shrinkJunkNear([merged, touching, far, small], merged, 10);
    const levels = result.blobs.map((blob: Blob) => [blob.kind, blob.level]);
    expect(levels).toEqual([['fruit', 3], ['junk', 1], ['junk', 2]]);
    expect(result.blobs[1].x).toBe(touching.x);
    expect(result.nextId).toBe(11);
  });
});
