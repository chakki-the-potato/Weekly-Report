import { isReordering, collides, type Blob } from '../game/blob';
import { QUEUE_ZONE_BOTTOM, type Bounds } from '../game/board';

const GRAVITY = 500;
const AIR_DRAG = 0.998;
const MAX_FREE_SPEED = 260;
const MAX_HELD_SPEED = 330;
const MAX_FALL_SPEED = 230;
const MAX_RISE_SPEED = 120;
const SOLVER_ITERATIONS = 6;
const REST_OVERLAP = 0.82;
const CONTACT_STIFFNESS = 0.45;
const WALL_SQUISH = 0.84;
const CONTACT_GRIP = 0.94;
const HOLD_PULL = 140;
const HOLD_DRAG = 0.8;
const GRAB_FOLLOW = 0.35;
const MIN_DISTANCE = 1e-4;
const SEPARATION_NUDGE = 0.01;

function inverseMass(blob: Blob): number {
  return blob.mode === 'grabbed' ? 0 : 1 / (blob.radius * blob.radius);
}

function keepInQueueZone(blob: Blob): void {
  if (blob.mode === 'free') {
    return;
  }
  const top = blob.radius;
  const bottom = Math.max(QUEUE_ZONE_BOTTOM - blob.radius, top);
  const clamped = Math.min(Math.max(blob.y, top), bottom);
  if (clamped !== blob.y) {
    blob.y = clamped;
    blob.prevY = clamped;
  }
}

function integrate(blob: Blob, dt: number): void {
  if (blob.mode === 'grabbed') {
    blob.prevX = blob.x;
    blob.prevY = blob.y;
    blob.x += (blob.targetX - blob.x) * GRAB_FOLLOW;
    blob.y += (blob.targetY - blob.y) * GRAB_FOLLOW;
    keepInQueueZone(blob);
    return;
  }
  let velocityX = (blob.x - blob.prevX) / dt;
  let velocityY = (blob.y - blob.prevY) / dt;
  if (blob.mode === 'free') {
    velocityY = Math.min(Math.max(velocityY + GRAVITY * dt, -MAX_RISE_SPEED), MAX_FALL_SPEED);
    velocityX *= AIR_DRAG;
    velocityY *= AIR_DRAG;
  } else {
    velocityX = (velocityX + (blob.targetX - blob.x) * HOLD_PULL * dt) * HOLD_DRAG;
    velocityY = (velocityY + (blob.targetY - blob.y) * HOLD_PULL * dt) * HOLD_DRAG;
  }
  const speed = Math.hypot(velocityX, velocityY);
  const speedLimit = blob.mode === 'free' ? MAX_FREE_SPEED : MAX_HELD_SPEED;
  if (speed > speedLimit) {
    velocityX *= speedLimit / speed;
    velocityY *= speedLimit / speed;
  }
  blob.prevX = blob.x;
  blob.prevY = blob.y;
  blob.x += velocityX * dt;
  blob.y += velocityY * dt;
}

const supported = new Set<Blob>();

function settle(blob: Blob): void {
  if (blob.mode !== 'free') {
    return;
  }
  blob.prevX = blob.x - (blob.x - blob.prevX) * CONTACT_GRIP;
}

function separate(first: Blob, second: Blob): void {
  const weightFirst = inverseMass(first);
  const weightSecond = inverseMass(second);
  const weightSum = weightFirst + weightSecond;
  if (weightSum === 0 || isReordering(first, second) || !collides(first, second)) {
    return;
  }
  let deltaX = second.x - first.x;
  let deltaY = second.y - first.y;
  let distance = Math.hypot(deltaX, deltaY);
  if (distance < MIN_DISTANCE) {
    deltaX = SEPARATION_NUDGE;
    deltaY = 0;
    distance = SEPARATION_NUDGE;
  }
  const rest = (first.radius + second.radius) * REST_OVERLAP;
  if (distance >= rest) {
    return;
  }
  if (first.mode === 'free' && second.mode === 'free') {
    supported.add(first.y < second.y ? first : second);
  }
  const push = ((rest - distance) * CONTACT_STIFFNESS) / distance / weightSum;
  const leavingTray = (first.mode === 'free') !== (second.mode === 'free');
  nudge(first, -deltaX * push * weightFirst, -deltaY * push * weightFirst, leavingTray);
  nudge(second, deltaX * push * weightSecond, deltaY * push * weightSecond, leavingTray);
}

function nudge(blob: Blob, moveX: number, moveY: number, leavingTray: boolean): void {
  if (leavingTray && blob.mode === 'free') {
    blob.y += Math.max(moveY, 0);
    return;
  }
  blob.x += moveX;
  blob.y += moveY;
}

function contain(blob: Blob, bounds: Bounds): void {
  const reach = blob.radius * WALL_SQUISH;
  if (blob.x < reach) {
    blob.x = reach;
  }
  if (blob.x > bounds.width - reach) {
    blob.x = bounds.width - reach;
  }
  if (blob.y > bounds.height - reach) {
    blob.y = bounds.height - reach;
    supported.add(blob);
  }
}

export function stepPhysics(blobs: readonly Blob[], dt: number, bounds: Bounds): void {
  supported.clear();
  for (const blob of blobs) {
    integrate(blob, dt);
  }
  for (let iteration = 0; iteration < SOLVER_ITERATIONS; iteration += 1) {
    for (let i = 0; i < blobs.length; i += 1) {
      for (let j = i + 1; j < blobs.length; j += 1) {
        separate(blobs[i], blobs[j]);
      }
    }
    for (const blob of blobs) {
      contain(blob, bounds);
      keepInQueueZone(blob);
    }
  }
  for (const blob of supported) {
    settle(blob);
  }
}
