import { describe, expect, it } from 'vitest';
import type { GameSnapshot } from '../src/game/game';
import { decodeBoard, encodeBoard } from '../src/versus/board-snapshot';

const SNAPSHOT: GameSnapshot = {
  score: 120,
  elapsed: 42,
  blobs: [
    { id: 3, level: 2, x: 108.4, y: 66.6, mode: 'held', slot: 0, kind: 'fruit', attack: true },
    { id: 7, level: 5, x: 240.5, y: 590.2, mode: 'free', slot: null, kind: 'fruit', attack: false },
    { id: 9, level: 1, x: 31.49, y: 401.51, mode: 'free', slot: null, kind: 'junk', attack: false },
  ],
};

describe('board snapshot', () => {
  it('packs the count and five numbers per piece', () => {
    expect(encodeBoard(SNAPSHOT)).toEqual([3, 3, 2, 108, 67, 6, 7, 5, 241, 590, 0, 9, 1, 31, 402, 1]);
  });

  it('round trips levels, rounded positions and flags', () => {
    const seeds = decodeBoard(encodeBoard(SNAPSHOT));
    expect(seeds).not.toBeNull();
    expect(
      seeds?.map((seed) => [seed.id, seed.level, seed.x, seed.y, seed.mode, seed.kind, seed.attack]),
    ).toEqual([
      [3, 2, 108, 67, 'held', 'fruit', true],
      [7, 5, 241, 590, 'free', 'fruit', false],
      [9, 1, 31, 402, 'free', 'junk', false],
    ]);
  });

  it('round trips an empty board', () => {
    expect(decodeBoard(encodeBoard({ score: 0, elapsed: 0, blobs: [] }))).toEqual([]);
  });

  it('rejects a board whose length does not match its count', () => {
    expect(decodeBoard([2, 1, 1, 10, 10, 0])).toBeNull();
  });
});
