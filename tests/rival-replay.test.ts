import { describe, expect, it } from 'vitest';
import { attackChanceAt } from '../src/game/attack-rate';
import { blobToSync, type Blob } from '../src/game/blob';
import { BOARD, SLOT_Y, slotAnchor } from '../src/game/board';
import { Game, type GameSync } from '../src/game/game';
import { CORRECTION_MS } from '../src/versus/correction-offsets';
import { InputRecorder } from '../src/versus/input-recorder';
import { RivalReplica } from '../src/versus/rival-replica';
import { SeededRandom, seatSeed } from '../src/versus/seeded-random';

const ROOM_SEED = 20261203;
const FRAME_MS = 1000 / 60;
const FRAME_SECONDS = FRAME_MS / 1000;
const SEND_EVERY_FRAMES = 12;
const MATCH_FRAMES = 600;
const DROP_EVERY_FRAMES = 50;
const DRAG_FRAMES = 20;
const SHIFT_X = 25;
const MAX_DRAIN_FRAMES = 5000;
const GRAB_STEP = 50;
const MOVE_STEP = 70;
const MOVE_X = 200;
const RELEASE_STEP = 100;
const TIMED_STEPS = 150;

interface Owner {
  readonly game: Game;
  readonly random: SeededRandom;
  readonly recorder: InputRecorder;
}

function createOwner(): Owner {
  const random = new SeededRandom(seatSeed(ROOM_SEED, 0));
  const game = new Game(
    BOARD,
    () => random.next(),
    { scoreChanged: () => undefined, finished: () => undefined },
    { attackChance: attackChanceAt },
  );
  return { game, random, recorder: new InputRecorder(game) };
}

function createReplica(): RivalReplica {
  return new RivalReplica(BOARD, seatSeed(ROOM_SEED, 0));
}

function shape(blobs: readonly Blob[]): { id: number; level: number; x: number; y: number }[] {
  return blobs.map((blob: Blob) => ({ id: blob.id, level: blob.level, x: blob.x, y: blob.y }));
}

function drain(replica: RivalReplica, target: number): void {
  for (let frame = 0; frame < MAX_DRAIN_FRAMES && replica.stepCount < target; frame += 1) {
    replica.frame(FRAME_MS);
  }
}

function playScript(owner: Owner, frame: number): void {
  const phase = frame % DROP_EVERY_FRAMES;
  const round = Math.floor(frame / DROP_EVERY_FRAMES);
  const anchor = slotAnchor(round % 3, BOARD);
  const targetX = 40 + ((round * 97) % 400);
  if (phase === 0) {
    owner.recorder.grabAt(anchor.x, anchor.y);
  } else if (phase < DRAG_FRAMES) {
    const progress = phase / DRAG_FRAMES;
    owner.recorder.moveGrab(anchor.x + (targetX - anchor.x) * progress, SLOT_Y + progress * 10);
    owner.recorder.moveGrab(anchor.x + (targetX - anchor.x) * progress, SLOT_Y + progress * 12);
  } else if (phase === DRAG_FRAMES) {
    owner.recorder.releaseGrab();
  }
  if (frame === 333) {
    owner.recorder.dropJunk(3, 123.456);
  }
}

describe('rival replay', () => {
  it('replays recorded inputs into exactly the same board and score', () => {
    const owner = createOwner();
    const replica = createReplica();
    for (let frame = 0; frame < MATCH_FRAMES; frame += 1) {
      playScript(owner, frame);
      owner.game.update(FRAME_SECONDS);
      if (frame % SEND_EVERY_FRAMES === SEND_EVERY_FRAMES - 1) {
        replica.receive({ upTo: owner.game.stepCount, events: owner.recorder.take(), sync: null });
      }
      replica.frame(FRAME_MS);
    }
    replica.receive({ upTo: owner.game.stepCount, events: owner.recorder.take(), sync: null });
    drain(replica, owner.game.stepCount);

    expect(owner.game.stepCount).toBeGreaterThan(1100);
    expect(owner.game.currentScore).toBeGreaterThan(0);
    expect(owner.game.blobs.some((blob: Blob) => blob.kind === 'junk')).toBe(true);
    expect(replica.stepCount).toBe(owner.game.stepCount);
    expect(shape(replica.simulatedBlobs)).toEqual(shape(owner.game.blobs));
    expect(replica.score).toBe(owner.game.currentScore);
  });

  it('adopts a sync exactly and eases the visual offset to zero over the correction time', () => {
    const owner = createOwner();
    owner.game.advance(120);
    const truth = owner.game.sync(owner.random.state);
    const shifted: GameSync = {
      ...truth,
      blobs: truth.blobs.map((blob) => ({ ...blob, x: blob.x + SHIFT_X, prevX: blob.prevX + SHIFT_X })),
    };
    const replica = createReplica();
    replica.receive({ upTo: shifted.step, events: [], sync: shifted });
    drain(replica, shifted.step);

    expect(replica.stepCount).toBe(shifted.step);
    expect(replica.simulatedBlobs.map(blobToSync)).toEqual(shifted.blobs);
    for (const blob of replica.simulatedBlobs) {
      expect(replica.offsetOf(blob.id).x).toBeCloseTo(-SHIFT_X, 9);
      expect(replica.offsetOf(blob.id).y).toBe(0);
    }
    const firstId = replica.simulatedBlobs[0].id;
    const rendered = replica.blobs.find((blob: Blob) => blob.id === firstId);
    expect(rendered?.x).toBeCloseTo(truth.blobs[0].x, 9);

    replica.frame(CORRECTION_MS / 4);
    replica.frame(CORRECTION_MS / 4);
    const halfway = replica.offsetOf(firstId).x;
    expect(halfway).toBeGreaterThan(-SHIFT_X / 2);
    expect(halfway).toBeLessThan(0);
    replica.frame(CORRECTION_MS / 4);
    replica.frame(CORRECTION_MS / 4);
    for (const blob of replica.simulatedBlobs) {
      expect(replica.offsetOf(blob.id)).toEqual({ x: 0, y: 0 });
    }
    expect(replica.blobs).toBe(replica.simulatedBlobs);
  });

  it('applies each event exactly at the step it is keyed to', () => {
    const owner = createOwner();
    const anchor = slotAnchor(0, BOARD);
    const ownerGrabbed: (number | null)[] = [];
    for (let step = 0; step <= TIMED_STEPS; step += 1) {
      if (step === GRAB_STEP) {
        expect(owner.recorder.grabAt(anchor.x, anchor.y)).toBe(true);
      }
      if (step === MOVE_STEP) {
        owner.recorder.moveGrab(MOVE_X, SLOT_Y);
      }
      if (step === RELEASE_STEP) {
        owner.recorder.releaseGrab();
      }
      ownerGrabbed.push(owner.game.grabbedId);
      if (step < TIMED_STEPS) {
        owner.game.advance(1);
      }
    }

    const replica = createReplica();
    replica.receive({ upTo: owner.game.stepCount, events: owner.recorder.take(), sync: null });
    const seen: { step: number; grabbedId: number | null }[] = [];
    while (replica.stepCount < owner.game.stepCount && seen.length < MAX_DRAIN_FRAMES) {
      replica.frame(FRAME_MS);
      seen.push({ step: replica.stepCount, grabbedId: replica.grabbedId });
    }

    expect(ownerGrabbed[GRAB_STEP - 1]).toBeNull();
    expect(ownerGrabbed[GRAB_STEP]).not.toBeNull();
    expect(seen.some((sample) => sample.step === GRAB_STEP)).toBe(true);
    for (const sample of seen) {
      expect(sample.grabbedId).toBe(ownerGrabbed[sample.step]);
    }
    expect(shape(replica.simulatedBlobs)).toEqual(shape(owner.game.blobs));
  });
});
