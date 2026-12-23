import { describe, expect, it } from 'vitest';
import { createBlob, type Blob } from '../src/game/blob';
import { BOARD } from '../src/game/board';
import { landingY } from '../src/render/drop-guide';

function resting(id: number, x: number, y: number): Blob {
  return createBlob({ id, level: 4, x, y, mode: 'free', slot: null });
}

describe('landingY', () => {
  it('reaches the floor when nothing is below', () => {
    expect(landingY([resting(1, 60, 600)], 300, BOARD)).toBe(BOARD.height);
  });

  it('stops at the highest piece under the pointer', () => {
    const lower = resting(1, 200, 590);
    const upper = resting(2, 200, 480);
    expect(landingY([lower, upper], 200, BOARD)).toBe(480 - upper.radius);
  });

  it('follows the curve of a piece hit off center', () => {
    const blob = resting(1, 200, 500);
    const offset = blob.radius * 0.6;
    expect(landingY([blob], 200 + offset, BOARD)).toBeCloseTo(500 - blob.radius * 0.8, 6);
  });

  it('ignores pieces still waiting in the tray', () => {
    const waiting = createBlob({ id: 3, level: 4, x: 200, y: 66, mode: 'held', slot: 1 });
    expect(landingY([waiting], 200, BOARD)).toBe(BOARD.height);
  });
});
