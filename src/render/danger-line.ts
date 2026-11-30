import type { Blob } from '../game/blob';
import { QUEUE_ZONE_BOTTOM, type Bounds } from '../game/board';

const SETTLED_AGE_SECONDS = 1;
const WARNING_DISTANCE = 160;
const TRAY_FILL = 'rgba(31, 95, 209, 0.05)';
const ALARM_RGB = '206, 44, 44';
const ALARM_MAX_ALPHA = 0.32;
const ALARM_BAND = 36;

export function dangerLevel(blobs: readonly Blob[]): number {
  let highestTop = Number.POSITIVE_INFINITY;
  for (const blob of blobs) {
    if (blob.mode === 'free' && blob.age > SETTLED_AGE_SECONDS) {
      highestTop = Math.min(highestTop, blob.y - blob.radius);
    }
  }
  return Math.min(Math.max(1 - highestTop / WARNING_DISTANCE, 0), 1);
}

export function paintTray(context: CanvasRenderingContext2D, bounds: Bounds, danger: number): void {
  context.fillStyle = TRAY_FILL;
  context.fillRect(0, 0, bounds.width, QUEUE_ZONE_BOTTOM);
  if (danger <= 0) {
    return;
  }
  const band = context.createLinearGradient(0, 0, 0, ALARM_BAND);
  band.addColorStop(0, `rgba(${ALARM_RGB}, ${(ALARM_MAX_ALPHA * danger).toFixed(3)})`);
  band.addColorStop(1, `rgba(${ALARM_RGB}, 0)`);
  context.fillStyle = band;
  context.fillRect(0, 0, bounds.width, ALARM_BAND);
}
