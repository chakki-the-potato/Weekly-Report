import { describe, expect, it } from 'vitest';
import type { Blob } from '../src/game/blob';
import { BOARD, QUEUE_ZONE_BOTTOM, SLOT_COUNT, SLOT_Y, slotAnchor } from '../src/game/board';
import { Game } from '../src/game/game';

const FRAME_SECONDS = 1 / 60;

interface Recorder {
  scores: number[];
  finishedWith: number | null;
}

const RANDOM_FOR_LEVEL: Record<number, number> = { 1: 0.1, 2: 0.5, 3: 0.7, 4: 0.9, 5: 0.97 };
const DISTINCT_LEVELS: readonly number[] = [1, 2, 3, 4, 5];

function queueOf(levels: readonly number[]): () => number {
  let index = 0;
  return (): number => {
    const level = levels[index % levels.length];
    index += 1;
    return RANDOM_FOR_LEVEL[level];
  };
}

function createGame(levels: readonly number[] = DISTINCT_LEVELS): { game: Game; recorder: Recorder } {
  const recorder: Recorder = { scores: [], finishedWith: null };
  const game = new Game(BOARD, queueOf(levels), {
    scoreChanged: (score: number) => recorder.scores.push(score),
    finished: (score: number) => {
      recorder.finishedWith = score;
    },
  });
  return { game, recorder };
}

function advance(game: Game, seconds: number): void {
  for (let elapsed = 0; elapsed < seconds; elapsed += FRAME_SECONDS) {
    game.update(FRAME_SECONDS);
  }
}

function dropFirstSlotAt(game: Game, x: number, slot = 0): void {
  const anchor = slotAnchor(slot, BOARD);
  expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
  game.moveGrab(x, SLOT_Y);
  advance(game, 0.4);
  game.releaseGrab();
}

function queued(game: Game): Blob[] {
  return game.blobs.filter((blob: Blob) => blob.mode !== 'free');
}

describe('Game', () => {
  it('starts with three waiting blobs', () => {
    const { game } = createGame();
    expect(queued(game)).toHaveLength(SLOT_COUNT);
  });

  it('merges two equal blobs into the next number and scores it', () => {
    const { game, recorder } = createGame([1, 2, 3, 1, 4, 5]);
    dropFirstSlotAt(game, 30);
    advance(game, 4);
    dropFirstSlotAt(game, 30, 2);
    advance(game, 4);
    const free = game.blobs.filter((blob: Blob) => blob.mode === 'free');
    expect(free).toHaveLength(1);
    expect(free[0].level).toBe(2);
    expect(recorder.scores).toEqual([4]);
  });

  it('merges waiting blobs with the same number when one is dragged into the other, and drops the result', () => {
    const { game, recorder } = createGame([1, 1, 3, 4, 5]);
    const anchor = slotAnchor(0, BOARD);
    expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
    game.moveGrab(slotAnchor(1, BOARD).x, SLOT_Y);
    advance(game, 0.5);
    expect(recorder.scores[0]).toBe(4);
    expect(game.grabbedId).toBeNull();
    advance(game, 4);
    expect(queued(game)).toHaveLength(SLOT_COUNT);
    const landed = game.blobs.filter((blob: Blob) => blob.mode === 'free');
    expect(landed.length).toBeGreaterThan(0);
    for (const blob of landed) {
      expect(blob.y - blob.radius).toBeGreaterThan(QUEUE_ZONE_BOTTOM);
    }
  });

  it('keeps waiting blobs inside the queue zone even when dragged far down', () => {
    const { game } = createGame();
    const anchor = slotAnchor(1, BOARD);
    expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
    game.moveGrab(BOARD.width, BOARD.height);
    advance(game, 0.6);
    for (const blob of queued(game)) {
      expect(blob.y + blob.radius).toBeLessThanOrEqual(QUEUE_ZONE_BOTTOM + 0.001);
      expect(blob.y - blob.radius).toBeGreaterThanOrEqual(-0.001);
      expect(blob.x).toBeGreaterThan(0);
      expect(blob.x).toBeLessThan(BOARD.width);
    }
  });

  it('lets a waiting blob move up and down a little inside the zone', () => {
    const { game } = createGame();
    const anchor = slotAnchor(1, BOARD);
    expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
    game.moveGrab(anchor.x + 60, QUEUE_ZONE_BOTTOM);
    advance(game, 0.4);
    const dragged = queued(game).find((blob: Blob) => blob.mode === 'grabbed');
    expect(dragged?.y).toBeGreaterThan(anchor.y);
  });

  it('swaps order with the neighbor it is dragged past', () => {
    const { game } = createGame();
    const middle = slotAnchor(1, BOARD);
    expect(game.grabAt(middle.x, middle.y)).toBe(true);
    const draggedId = game.grabbedId;
    game.moveGrab(slotAnchor(2, BOARD).x + 4, SLOT_Y);
    advance(game, 0.6);
    const dragged = game.blobs.find((blob: Blob) => blob.id === draggedId);
    expect(dragged?.slot).toBe(2);
    const slots = queued(game)
      .map((blob: Blob) => blob.slot)
      .sort();
    expect(slots).toEqual([0, 1, 2]);
  });

  it('refills the queue after a drop', () => {
    const { game } = createGame();
    dropFirstSlotAt(game, 320);
    advance(game, 1);
    const slots = queued(game)
      .map((blob: Blob) => blob.slot)
      .sort();
    expect(slots).toEqual([0, 1, 2]);
  });

  it('always drops on release, even right at its own slot', () => {
    const { game } = createGame();
    const anchor = slotAnchor(0, BOARD);
    expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
    game.releaseGrab();
    expect(game.blobs.filter((blob: Blob) => blob.mode === 'free')).toHaveLength(1);
    expect(game.grabbedId).toBeNull();
  });

  it('lets a pile come to rest inside the board instead of sliding around', () => {
    let seed = 11;
    const random = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const game = new Game(BOARD, random, { scoreChanged: () => undefined, finished: () => undefined });
    const anchor = slotAnchor(0, BOARD);
    for (let drop = 0; drop < 14; drop += 1) {
      expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
      game.moveGrab(40 + random() * 320, SLOT_Y);
      advance(game, 0.4);
      game.releaseGrab();
      advance(game, 1.6);
    }
    advance(game, 8);
    const free = game.blobs.filter((blob: Blob) => blob.mode === 'free');
    expect(free.length).toBeGreaterThan(0);
    for (const blob of free) {
      expect(Number.isFinite(blob.x) && Number.isFinite(blob.y)).toBe(true);
      expect(blob.x).toBeGreaterThan(0);
      expect(blob.x).toBeLessThan(BOARD.width);
      expect(blob.y).toBeLessThan(BOARD.height);
      expect(Math.hypot(blob.x - blob.prevX, blob.y - blob.prevY) * 120).toBeLessThan(12);
      for (const edge of blob.rim) {
        expect(Number.isFinite(edge)).toBe(true);
      }
    }
  });

  it('ends once the pile climbs out of the top', () => {
    let seed = 5;
    const random = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const recorder: Recorder = { scores: [], finishedWith: null };
    const game = new Game(BOARD, random, {
      scoreChanged: (score: number) => recorder.scores.push(score),
      finished: (score: number) => {
        recorder.finishedWith = score;
      },
    });
    const anchor = slotAnchor(0, BOARD);
    for (let drop = 0; drop < 600 && recorder.finishedWith === null; drop += 1) {
      if (game.grabAt(anchor.x, anchor.y)) {
        game.moveGrab(20 + random() * (BOARD.width - 40), SLOT_Y);
        advance(game, 0.3);
        game.releaseGrab();
      }
      advance(game, 0.5);
    }
    expect(recorder.finishedWith).not.toBeNull();
    expect(game.grabAt(anchor.x, anchor.y)).toBe(false);
  }, 90000);

  it('does not end when a single blob bounces up through the top for a moment', () => {
    const { game, recorder } = createGame();
    dropFirstSlotAt(game, BOARD.width / 2);
    advance(game, 4);
    const free = game.blobs.find((blob: Blob) => blob.mode === 'free');
    expect(free).toBeDefined();
    if (free === undefined) {
      return;
    }
    free.y = QUEUE_ZONE_BOTTOM;
    free.prevY = QUEUE_ZONE_BOTTOM + 3;
    advance(game, 5);
    expect(recorder.finishedWith).toBeNull();
  });

  it('merges a pile blob that bounces into a waiting blob of the same number and drops it', () => {
    const { game, recorder } = createGame([1, 2, 3, 4, 5]);
    dropFirstSlotAt(game, BOARD.width / 2);
    advance(game, 4);
    const waiting = queued(game).find((blob: Blob) => blob.level === 3);
    const landed = game.blobs.find((blob: Blob) => blob.mode === 'free');
    expect(waiting).toBeDefined();
    expect(landed).toBeDefined();
    if (waiting === undefined || landed === undefined) {
      return;
    }
    const pileBlob = game.blobs.find((blob: Blob) => blob.mode === 'free' && blob.level === 1);
    expect(pileBlob).toBe(landed);
    const bouncer = landed as Blob & { level: number };
    Object.assign(bouncer, { level: 3 });
    bouncer.x = waiting.x;
    bouncer.prevX = waiting.x;
    bouncer.y = waiting.y + waiting.radius + bouncer.radius + 2;
    bouncer.prevY = bouncer.y + 2;
    advance(game, 0.3);
    expect(recorder.scores).toContain(16);
    advance(game, 4);
    for (const blob of game.blobs.filter((item: Blob) => item.mode === 'free')) {
      expect(blob.y - blob.radius).toBeGreaterThan(QUEUE_ZONE_BOTTOM);
    }
  });

  it('never lets a blob rest on top of a waiting blob', () => {
    const { game, recorder } = createGame([1, 2, 3, 4, 5]);
    dropFirstSlotAt(game, 30);
    advance(game, 4);
    const waiting = queued(game).find((blob: Blob) => blob.slot === 1);
    const landed = game.blobs.find((blob: Blob) => blob.mode === 'free');
    expect(waiting).toBeDefined();
    expect(landed).toBeDefined();
    if (waiting === undefined || landed === undefined) {
      return;
    }
    landed.x = waiting.x;
    landed.prevX = waiting.x;
    landed.y = landed.radius;
    landed.prevY = landed.y;
    advance(game, 5);
    expect(landed.y - landed.radius).toBeGreaterThan(QUEUE_ZONE_BOTTOM);
    expect(recorder.finishedWith).toBeNull();
  });

  it('bumps the waiting blobs when a piece has just been dropped from the tray', () => {
    const { game } = createGame([1, 2, 3, 4, 5]);
    const anchor = slotAnchor(0, BOARD);
    expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
    const droppedId = game.grabbedId;
    game.releaseGrab();
    advance(game, 0.5);
    const dropped = game.blobs.find((blob: Blob) => blob.id === droppedId);
    const neighbor = queued(game).find((blob: Blob) => blob.slot === 1);
    expect(dropped).toBeDefined();
    expect(neighbor).toBeDefined();
    if (dropped === undefined || neighbor === undefined) {
      return;
    }
    dropped.age = 0;
    dropped.x = neighbor.x - 10;
    dropped.prevX = dropped.x;
    dropped.y = neighbor.y;
    dropped.prevY = dropped.y;
    const neighborStartX = neighbor.x;
    advance(game, 0.1);
    const gap = Math.hypot(dropped.x - neighbor.x, dropped.y - neighbor.y) / (dropped.radius + neighbor.radius);
    expect(gap).toBeGreaterThan(0.6);
    expect(Math.abs(neighbor.x - neighborStartX)).toBeGreaterThan(1);
  });

  it('drops a released piece straight down instead of letting the tray shove it sideways', () => {
    const { game } = createGame([5, 5, 4, 5, 3]);
    const anchor = slotAnchor(1, BOARD);
    expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
    const droppedId = game.grabbedId;
    game.releaseGrab();
    const dropped = game.blobs.find((blob: Blob) => blob.id === droppedId);
    expect(dropped).toBeDefined();
    if (dropped === undefined) {
      return;
    }
    const startX = dropped.x;
    let widestDrift = 0;
    for (let frame = 0; frame < 60; frame += 1) {
      game.update(FRAME_SECONDS);
      widestDrift = Math.max(widestDrift, Math.abs(dropped.x - startX));
    }
    expect(widestDrift).toBeLessThan(1);
    expect(dropped.y).toBeGreaterThan(QUEUE_ZONE_BOTTOM);
  });

  it('merges equal blobs whose drawn shapes touch even when their centers are apart', () => {
    const { game, recorder } = createGame([1, 2, 3, 4, 5]);
    dropFirstSlotAt(game, 100);
    advance(game, 4);
    const settled = game.blobs.filter((blob: Blob) => blob.mode === 'free');
    expect(settled).toHaveLength(1);
    const twin: Blob = {
      ...settled[0],
      id: 9999,
      x: settled[0].x + settled[0].radius * 2.2,
      prevX: settled[0].x + settled[0].radius * 2.2,
      rim: new Float32Array(settled[0].rim.length).fill(settled[0].radius * 1.2),
      rimVelocity: new Float32Array(settled[0].rim.length),
    };
    settled[0].rim.fill(settled[0].radius * 1.2);
    (game.blobs as Blob[]).push(twin);
    game.update(FRAME_SECONDS);
    expect(recorder.scores.at(-1)).toBe(4);
  });

  it('slides down a side wall instead of sticking to it', () => {
    const { game } = createGame();
    dropFirstSlotAt(game, 0);
    advance(game, 4);
    const landed = game.blobs.find((blob: Blob) => blob.mode === 'free');
    expect(landed).toBeDefined();
    expect(landed?.y ?? 0).toBeGreaterThan(BOARD.height - (landed?.radius ?? 0) * 1.2);
  });

  it('keeps blobs inside the side and bottom walls', () => {
    const { game } = createGame();
    dropFirstSlotAt(game, BOARD.width - 5);
    advance(game, 4);
    const free = game.blobs.filter((blob: Blob) => blob.mode === 'free');
    expect(free).toHaveLength(1);
    expect(free[0].x).toBeLessThan(BOARD.width);
    expect(free[0].y).toBeLessThan(BOARD.height);
    expect(free[0].y).toBeGreaterThan(BOARD.height - free[0].radius * 2);
  });
});

describe('Game tray refill', () => {
  it('slides the next waiting blob in no faster than a calm pace', () => {
    const { game } = createGame();
    const anchor = slotAnchor(0, BOARD);
    expect(game.grabAt(anchor.x, anchor.y)).toBe(true);
    game.releaseGrab();
    let peak = 0;
    for (let elapsed = 0; elapsed < 2; elapsed += FRAME_SECONDS) {
      game.update(FRAME_SECONDS);
      for (const blob of queued(game)) {
        peak = Math.max(peak, Math.abs(blob.x - blob.prevX) * 120);
      }
    }
    expect(peak).toBeLessThanOrEqual(340);
  });
});
