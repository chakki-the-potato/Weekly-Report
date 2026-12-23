import type { Blob } from '../game/blob';
import type { Bounds } from '../game/board';

const GUIDE_STROKE = 'rgba(31, 95, 209, 0.38)';
const GUIDE_WIDTH = 2;
const GUIDE_DASH: readonly number[] = [2, 8];

export function landingY(blobs: readonly Blob[], x: number, bounds: Bounds): number {
  let landing = bounds.height;
  for (const blob of blobs) {
    const offset = Math.abs(blob.x - x);
    if (blob.mode === 'free' && offset < blob.radius) {
      landing = Math.min(landing, blob.y - Math.sqrt(blob.radius ** 2 - offset ** 2));
    }
  }
  return landing;
}

export function paintDropGuide(
  context: CanvasRenderingContext2D,
  blobs: readonly Blob[],
  grabbedId: number | null,
  bounds: Bounds,
): void {
  const grabbed = blobs.find((blob: Blob) => blob.id === grabbedId);
  if (grabbed === undefined) {
    return;
  }
  const top = grabbed.y + grabbed.radius;
  const bottom = landingY(blobs, grabbed.x, bounds);
  if (bottom <= top) {
    return;
  }
  context.save();
  context.strokeStyle = GUIDE_STROKE;
  context.lineWidth = GUIDE_WIDTH;
  context.lineCap = 'round';
  context.setLineDash([...GUIDE_DASH]);
  context.beginPath();
  context.moveTo(grabbed.x, top);
  context.lineTo(grabbed.x, bottom);
  context.stroke();
  context.restore();
}
