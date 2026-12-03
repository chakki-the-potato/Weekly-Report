import { createBlob, type Blob } from './blob';

export const JUNK_TOUCH_GAP = 8;

export interface JunkShrinkResult {
  readonly blobs: Blob[];
  readonly nextId: number;
}

function touchesJunk(junk: Blob, merged: Blob): boolean {
  const distance = Math.hypot(junk.x - merged.x, junk.y - merged.y);
  return distance < junk.radius + merged.radius + JUNK_TOUCH_GAP;
}

export function shrinkJunkNear(blobs: readonly Blob[], merged: Blob, nextId: number): JunkShrinkResult {
  let id = nextId;
  const result: Blob[] = [];
  for (const blob of blobs) {
    if (blob.kind !== 'junk' || blob === merged || !touchesJunk(blob, merged)) {
      result.push(blob);
      continue;
    }
    if (blob.level <= 1) {
      continue;
    }
    result.push(
      createBlob({
        id,
        level: blob.level - 1,
        x: blob.x,
        y: blob.y,
        prevX: blob.prevX,
        prevY: blob.prevY,
        age: blob.age,
        mode: 'free',
        slot: null,
        kind: 'junk',
      }),
    );
    id += 1;
  }
  return { blobs: result, nextId: id };
}
