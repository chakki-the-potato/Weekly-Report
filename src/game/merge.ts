import { RIM_POINTS, type Blob } from './blob';

const TOUCH_GAP = 5;

function reachToward(blob: Blob, directionX: number, directionY: number): number {
  const turn = Math.atan2(directionY, directionX) / (Math.PI * 2);
  const index = (Math.round(turn * RIM_POINTS) + RIM_POINTS) % RIM_POINTS;
  return blob.rim[index];
}

function touches(first: Blob, second: Blob): boolean {
  const deltaX = second.x - first.x;
  const deltaY = second.y - first.y;
  const distance = Math.hypot(deltaX, deltaY);
  if (distance < first.radius + second.radius) {
    return true;
  }
  const drawnReach = reachToward(first, deltaX, deltaY) + reachToward(second, -deltaX, -deltaY);
  return distance < drawnReach + TOUCH_GAP;
}

export interface MergePair {
  readonly first: Blob;
  readonly second: Blob;
}

export function findMergePairs(blobs: readonly Blob[]): MergePair[] {
  const taken = new Set<number>();
  const pairs: MergePair[] = [];
  for (let i = 0; i < blobs.length; i += 1) {
    const first = blobs[i];
    if (taken.has(first.id) || first.kind === 'junk') {
      continue;
    }
    for (let j = i + 1; j < blobs.length; j += 1) {
      const second = blobs[j];
      if (taken.has(second.id) || second.kind === 'junk' || second.level !== first.level) {
        continue;
      }
      if (touches(first, second)) {
        taken.add(first.id);
        taken.add(second.id);
        pairs.push({ first, second });
        break;
      }
    }
  }
  return pairs;
}
