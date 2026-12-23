import { blobFromSync, blobToSync, createBlob, type Blob, type BlobSeed, type BlobSync } from './blob';
import { SLOT_COUNT, SLOT_Y, slotAnchor, type Bounds } from './board';
import { shrinkJunkNear } from './junk';
import { QUEUE_MAX_LEVEL, pickQueueLevel, radiusOf, valueOf } from './levels';
import { findMergePairs, type MergePair } from './merge';
import { updateRims } from '../physics/rim';
import { stepPhysics } from '../physics/step';

export const FIXED_STEP = 1 / 120;
const MAX_FRAME_SECONDS = 1 / 30;
const RELEASE_TOLERANCE = 1;
const OVERFLOW_SECONDS = 1;
const OVERFLOW_GRACE_SECONDS = 1;
const RESTING_SPEED = 80;
const MERGE_START_RATIO = 0.7;
const MERGE_POP_SPEED = 3.2;
const MIN_JUNK_LEVEL = 1;

export interface MergeEvent {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly points: number;
}

export interface GameListener {
  scoreChanged(score: number): void;
  finished(score: number): void;
  merged?(event: MergeEvent): void;
  attacked?(level: number): void;
}

export interface GameSnapshot {
  readonly blobs: readonly BlobSeed[];
  readonly score: number;
  readonly elapsed: number;
}

export interface GameSync {
  readonly step: number;
  readonly score: number;
  readonly elapsed: number;
  readonly nextId: number;
  readonly rngState: number;
  readonly grabbedId: number | null;
  readonly pointerX: number;
  readonly pointerY: number;
  readonly finished: boolean;
  readonly releasing?: boolean;
  readonly blobs: readonly BlobSync[];
}

export interface GameOptions {
  readonly attackChance?: (elapsedSeconds: number) => number;
  readonly restore?: GameSnapshot;
  readonly sync?: GameSync;
}

export class Game {
  private blobList: Blob[] = [];
  private score = 0;
  private isFinished = false;
  private accumulator = 0;
  private nextId = 1;
  private grabbed: Blob | null = null;
  private isReleasing = false;
  private pointerX = 0;
  private pointerY = 0;
  private elapsed = 0;
  private steps = 0;
  private readonly attackChance: (elapsedSeconds: number) => number;

  constructor(
    private readonly bounds: Bounds,
    private readonly random: () => number,
    private readonly listener: GameListener,
    options: GameOptions = {},
  ) {
    this.attackChance = options.attackChance ?? (() => 0);
    if (options.sync !== undefined) {
      this.adopt(options.sync);
      return;
    }
    if (options.restore !== undefined) {
      this.restoreFrom(options.restore);
      return;
    }
    for (let slot = 0; slot < SLOT_COUNT; slot += 1) {
      this.spawnQueued(slot, slotAnchor(slot, bounds).x);
    }
  }

  snapshot(): GameSnapshot {
    const blobs: BlobSeed[] = this.blobList.map((blob: Blob): BlobSeed => {
      const held = blob.mode === 'grabbed' && blob.slot !== null;
      const anchor = held ? slotAnchor(blob.slot as number, this.bounds) : null;
      return {
        id: blob.id,
        level: blob.level,
        x: anchor === null ? blob.x : anchor.x,
        y: anchor === null ? blob.y : anchor.y,
        mode: held ? 'held' : blob.mode,
        slot: blob.slot,
        kind: blob.kind,
        attack: blob.attack,
      };
    });
    return { blobs, score: this.score, elapsed: this.elapsed };
  }

  sync(rngState: number): GameSync {
    return {
      step: this.steps,
      score: this.score,
      elapsed: this.elapsed,
      nextId: this.nextId,
      rngState,
      grabbedId: this.grabbedId,
      pointerX: this.pointerX,
      pointerY: this.pointerY,
      finished: this.isFinished,
      releasing: this.isReleasing,
      blobs: this.blobList.map(blobToSync),
    };
  }

  adopt(sync: GameSync): void {
    this.blobList = sync.blobs.map(blobFromSync);
    this.steps = sync.step;
    this.score = sync.score;
    this.elapsed = sync.elapsed;
    this.nextId = sync.nextId;
    this.pointerX = sync.pointerX;
    this.pointerY = sync.pointerY;
    this.isFinished = sync.finished;
    this.isReleasing = sync.releasing === true;
    this.accumulator = 0;
    this.grabbed = this.blobList.find((blob: Blob) => blob.id === sync.grabbedId) ?? null;
  }

  dropJunk(level: number, x: number): void {
    if (this.isFinished) {
      return;
    }
    const clamped = Math.min(Math.max(Math.round(level), MIN_JUNK_LEVEL), QUEUE_MAX_LEVEL);
    const radius = radiusOf(clamped);
    this.blobList.push(
      createBlob({
        id: this.nextId,
        level: clamped,
        x: Math.min(Math.max(x, radius), this.bounds.width - radius),
        y: SLOT_Y,
        mode: 'free',
        slot: null,
        kind: 'junk',
      }),
    );
    this.nextId += 1;
  }

  private restoreFrom(snapshot: GameSnapshot): void {
    for (const seed of snapshot.blobs) {
      this.blobList.push(createBlob({ ...seed, id: this.nextId }));
      this.nextId += 1;
    }
    this.score = snapshot.score;
    this.elapsed = snapshot.elapsed;
  }

  get blobs(): readonly Blob[] {
    return this.blobList;
  }

  get stepCount(): number {
    return this.steps;
  }

  get currentScore(): number {
    return this.score;
  }

  get finished(): boolean {
    return this.isFinished;
  }

  get grabbedId(): number | null {
    return this.grabbed === null ? null : this.grabbed.id;
  }

  update(seconds: number): void {
    const frame = Math.min(seconds, MAX_FRAME_SECONDS);
    if (this.isFinished) {
      updateRims(this.blobList, frame, FIXED_STEP, this.bounds);
      return;
    }
    this.accumulator += frame;
    while (this.accumulator >= FIXED_STEP && !this.isFinished) {
      this.step();
      this.accumulator -= FIXED_STEP;
    }
  }

  advance(steps: number): number {
    let done = 0;
    while (done < steps && !this.isFinished) {
      this.step();
      done += 1;
    }
    return done;
  }

  finish(): void {
    if (this.isFinished) {
      return;
    }
    this.isFinished = true;
    this.listener.finished(this.score);
  }

  grabAt(x: number, y: number): boolean {
    if (this.isFinished || (this.grabbed !== null && !this.isReleasing)) {
      return false;
    }
    this.dropGrabbed();
    const nearest = this.nearestHeld(x);
    if (nearest === null) {
      return false;
    }
    nearest.mode = 'grabbed';
    this.grabbed = nearest;
    this.pointerX = x;
    this.pointerY = y;
    return true;
  }

  moveGrab(x: number, y: number): void {
    this.pointerX = x;
    this.pointerY = y;
  }

  releaseGrab(): void {
    if (this.grabbed === null) {
      return;
    }
    this.isReleasing = true;
    this.dropWhenAimed();
  }

  /** Puts the piece in hand back in the tray. A piece already let go still drops where it was aimed. */
  cancelGrab(): void {
    if (this.grabbed === null || this.isReleasing) {
      return;
    }
    this.grabbed.mode = 'held';
    this.grabbed = null;
  }

  private nearestHeld(x: number): Blob | null {
    let nearest: Blob | null = null;
    for (const blob of this.blobList) {
      if (blob.mode === 'held' && (nearest === null || Math.abs(blob.x - x) < Math.abs(nearest.x - x))) {
        nearest = blob;
      }
    }
    return nearest;
  }

  private aimXOf(blob: Blob): number {
    return Math.min(Math.max(this.pointerX, blob.radius), this.bounds.width - blob.radius);
  }

  private dropWhenAimed(): void {
    const blob = this.grabbed;
    if (this.isReleasing && blob !== null && Math.abs(blob.x - this.aimXOf(blob)) <= RELEASE_TOLERANCE) {
      this.dropGrabbed();
    }
  }

  private dropGrabbed(): void {
    const blob = this.grabbed;
    if (blob === null || blob.slot === null) {
      return;
    }
    this.grabbed = null;
    this.isReleasing = false;
    const slot = blob.slot;
    blob.mode = 'free';
    blob.slot = null;
    blob.age = 0;
    blob.prevX = blob.x;
    blob.prevY = blob.y;
    this.consumeSlot(slot);
  }

  private step(): void {
    this.steps += 1;
    this.elapsed += FIXED_STEP;
    this.applyTargets();
    stepPhysics(this.blobList, FIXED_STEP, this.bounds);
    this.dropWhenAimed();
    this.resolveMerges();
    this.trackOverflow();
    updateRims(this.blobList, FIXED_STEP, FIXED_STEP, this.bounds);
  }

  private applyTargets(): void {
    this.swapPastNeighbors();
    for (const blob of this.blobList) {
      if (blob.slot === null) {
        continue;
      }
      const anchor = slotAnchor(blob.slot, this.bounds);
      if (blob.mode === 'grabbed') {
        blob.targetX = this.aimXOf(blob);
        blob.targetY = this.pointerY;
      } else {
        blob.targetX = anchor.x;
        blob.targetY = anchor.y;
      }
    }
  }

  private swapPastNeighbors(): void {
    const grabbed = this.grabbed;
    if (grabbed === null || grabbed.slot === null) {
      return;
    }
    for (const blob of this.blobList) {
      if (blob === grabbed || blob.slot === null || Math.abs(blob.slot - grabbed.slot) !== 1) {
        continue;
      }
      const neighborX = slotAnchor(blob.slot, this.bounds).x;
      const crossed =
        blob.slot > grabbed.slot ? grabbed.x > neighborX : grabbed.x < neighborX;
      if (crossed) {
        const slot = grabbed.slot;
        grabbed.slot = blob.slot;
        blob.slot = slot;
        return;
      }
    }
  }

  private spawnQueued(slot: number, x: number): void {
    const anchor = slotAnchor(slot, this.bounds);
    const level = pickQueueLevel(this.random);
    const chance = this.attackChance(this.elapsed);
    const attack = chance > 0 && this.random() < chance;
    const blob = createBlob({
      id: this.nextId,
      level,
      x: Math.min(x, this.bounds.width - radiusOf(level)),
      y: anchor.y,
      mode: 'held',
      slot,
      attack,
    });
    this.nextId += 1;
    this.blobList.push(blob);
  }

  private consumeSlot(slot: number): void {
    for (const blob of this.blobList) {
      if (blob.slot !== null && blob.slot > slot) {
        blob.slot -= 1;
      }
    }
    this.spawnQueued(SLOT_COUNT - 1, this.bounds.width);
  }

  private resolveMerges(): void {
    const pairs = findMergePairs(this.blobList);
    for (const pair of pairs) {
      this.merge(pair);
    }
  }

  private merge(pair: MergePair): void {
    const { first, second } = pair;
    const freedSlots: number[] = [first.slot, second.slot]
      .filter((slot: number | null): slot is number => slot !== null)
      .sort((a: number, b: number) => b - a);
    if (this.grabbed === first || this.grabbed === second) {
      this.grabbed = null;
      this.isReleasing = false;
    }
    this.blobList = this.blobList.filter((blob: Blob) => blob !== first && blob !== second);
    for (const slot of freedSlots) {
      this.consumeSlot(slot);
    }
    const merged = createBlob({
      id: this.nextId,
      level: first.level + 1,
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
      mode: 'free',
      slot: null,
    });
    this.nextId += 1;
    merged.prevX = merged.x - (first.x - first.prevX + second.x - second.prevX) / 2;
    merged.prevY = merged.y - (first.y - first.prevY + second.y - second.prevY) / 2;
    merged.rim.fill(merged.radius * MERGE_START_RATIO);
    merged.rimVelocity.fill(merged.radius * MERGE_POP_SPEED);
    this.blobList.push(merged);
    const shrunk = shrinkJunkNear(this.blobList, merged, this.nextId);
    this.blobList = shrunk.blobs;
    this.nextId = shrunk.nextId;
    if (first.attack || second.attack) {
      this.listener.attacked?.(first.level);
    }
    const points = valueOf(merged.level);
    this.score += points;
    this.listener.scoreChanged(this.score);
    this.listener.merged?.({ x: merged.x, y: merged.y, radius: merged.radius, points });
  }

  private trackOverflow(): void {
    for (const blob of this.blobList) {
      if (blob.mode !== 'free') {
        continue;
      }
      blob.age += FIXED_STEP;
      const speed = Math.hypot(blob.x - blob.prevX, blob.y - blob.prevY) / FIXED_STEP;
      const isResting = speed < RESTING_SPEED;
      if (blob.y - blob.radius < 0 && blob.age > OVERFLOW_GRACE_SECONDS && isResting) {
        blob.overflow += FIXED_STEP;
      } else {
        blob.overflow = 0;
      }
      if (blob.overflow >= OVERFLOW_SECONDS) {
        this.finish();
        return;
      }
    }
  }
}
