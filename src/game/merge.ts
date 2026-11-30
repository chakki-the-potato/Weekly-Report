import type { Blob } from './blob';

const MERGE_REACH = 1;

export interface MergePair {
  readonly first: Blob;
  readonly second: Blob;
}

export function findMergePairs(blobs: readonly Blob[]): MergePair[] {
  const taken = new Set<number>();
  const pairs: MergePair[] = [];
  for (let i = 0; i < blobs.length; i += 1) {
    const first = blobs[i];
    if (taken.has(first.id)) {
      continue;
    }
    for (let j = i + 1; j < blobs.length; j += 1) {
      const second = blobs[j];
      if (taken.has(second.id) || second.level !== first.level) {
        continue;
      }
      const distance = Math.hypot(second.x - first.x, second.y - first.y);
      if (distance < (first.radius + second.radius) * MERGE_REACH) {
        taken.add(first.id);
        taken.add(second.id);
        pairs.push({ first, second });
        break;
      }
    }
  }
  return pairs;
}
