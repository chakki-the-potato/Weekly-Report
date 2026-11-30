import { RIM_COS, RIM_POINTS, RIM_SIN, isReordering, collides, type Blob } from '../game/blob';
import type { Bounds } from '../game/board';

const NEIGHBOR_REACH = 1.3;
const FACE_GAP = 4;
const MIN_FACE_RATIO = 0.35;
const MIN_FACING = 0.05;
const MAX_BULGE = 1.35;
const MIN_RIM_RATIO = 0.3;
const RIM_STIFFNESS = 120;
const RIM_DAMPING = 3.2;
const STRETCH_FULL_SPEED = 700;
const MAX_STRETCH = 0.22;
const SMOOTH_CENTER = 0.5;
const SMOOTH_SIDE = 0.25;

const limit = new Float32Array(RIM_POINTS);
const target = new Float32Array(RIM_POINTS);
const smoothed = new Float32Array(RIM_POINTS);

function clipToPlane(distanceToPlane: number, normalX: number, normalY: number): void {
  for (let index = 0; index < RIM_POINTS; index += 1) {
    const facing = RIM_COS[index] * normalX + RIM_SIN[index] * normalY;
    if (facing > MIN_FACING) {
      limit[index] = Math.min(limit[index], distanceToPlane / facing);
    }
  }
}

function computeLimits(blob: Blob, blobs: readonly Blob[], bounds: Bounds): void {
  limit.fill(Number.POSITIVE_INFINITY);
  clipToPlane(blob.x, -1, 0);
  clipToPlane(bounds.width - blob.x, 1, 0);
  clipToPlane(bounds.height - blob.y, 0, 1);
  for (const other of blobs) {
    if (other === blob || isReordering(blob, other) || !collides(blob, other)) {
      continue;
    }
    const deltaX = other.x - blob.x;
    const deltaY = other.y - blob.y;
    const distance = Math.hypot(deltaX, deltaY);
    if (distance === 0 || distance > (blob.radius + other.radius) * NEIGHBOR_REACH) {
      continue;
    }
    const powerLine =
      (distance * distance + blob.radius * blob.radius - other.radius * other.radius) /
      (2 * distance);
    const face = Math.max(powerLine - FACE_GAP / 2, blob.radius * MIN_FACE_RATIO);
    clipToPlane(face, deltaX / distance, deltaY / distance);
  }
}

function computeTargets(blob: Blob, stepSeconds: number): void {
  const radius = blob.radius;
  const velocityX = (blob.x - blob.prevX) / stepSeconds;
  const velocityY = (blob.y - blob.prevY) / stepSeconds;
  const speed = Math.hypot(velocityX, velocityY);
  const stretch = Math.min(speed / STRETCH_FULL_SPEED, 1) * MAX_STRETCH;
  let lostArea = 0;
  let freeCount = 0;
  for (let index = 0; index < RIM_POINTS; index += 1) {
    const along =
      speed === 0 ? 0 : (RIM_COS[index] * velocityX + RIM_SIN[index] * velocityY) / speed;
    const stretched = radius * (1 + stretch * (2 * along * along - 1));
    const clipped = Math.min(stretched, limit[index]);
    target[index] = clipped;
    lostArea += Math.max(stretched * stretched - clipped * clipped, 0);
    if (limit[index] > radius) {
      freeCount += 1;
    }
  }
  if (freeCount > 0 && lostArea > 0) {
    const bulge = Math.min(Math.sqrt(1 + lostArea / (freeCount * radius * radius)), MAX_BULGE);
    for (let index = 0; index < RIM_POINTS; index += 1) {
      if (limit[index] > radius) {
        target[index] = Math.min(target[index] * bulge, limit[index]);
      }
    }
  }
  for (let index = 0; index < RIM_POINTS; index += 1) {
    const before = target[(index + RIM_POINTS - 1) % RIM_POINTS];
    const after = target[(index + 1) % RIM_POINTS];
    const blended = target[index] * SMOOTH_CENTER + (before + after) * SMOOTH_SIDE;
    smoothed[index] = Math.max(Math.min(blended, limit[index]), radius * MIN_RIM_RATIO);
  }
}

export function updateRims(
  blobs: readonly Blob[],
  dt: number,
  stepSeconds: number,
  bounds: Bounds,
): void {
  const damping = Math.exp(-RIM_DAMPING * dt);
  for (const blob of blobs) {
    computeLimits(blob, blobs, bounds);
    computeTargets(blob, stepSeconds);
    for (let index = 0; index < RIM_POINTS; index += 1) {
      const velocity =
        (blob.rimVelocity[index] + (smoothed[index] - blob.rim[index]) * RIM_STIFFNESS * dt) *
        damping;
      blob.rimVelocity[index] = velocity;
      blob.rim[index] = Math.max(blob.rim[index] + velocity * dt, blob.radius * MIN_RIM_RATIO);
    }
  }
}
