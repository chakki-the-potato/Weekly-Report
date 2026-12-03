import { describe, expect, it } from 'vitest';
import type { PlayerInfo, Seat } from '../src/versus/protocol';
import { sharedAssignment, sharedPhotoPool } from '../src/versus/shared-photos';

function player(seat: Seat, photos: readonly string[]): PlayerInfo {
  return { seat, name: `p${seat}`, photos, ready: true, connected: true, away: false, rematch: false };
}

describe('shared photos', () => {
  it('interleaves the two players photo by photo', () => {
    const pool = sharedPhotoPool([player(0, ['a0', 'a1', 'a2']), player(1, ['b0'])]);
    expect(pool).toEqual(['a0', 'b0', 'a1', 'a2']);
  });

  it('orders by seat even when players arrive out of order', () => {
    const pool = sharedPhotoPool([player(1, ['b0', 'b1']), player(0, ['a0'])]);
    expect(pool).toEqual(['a0', 'b0', 'b1']);
  });

  it('is empty when nobody picked photos', () => {
    expect(sharedPhotoPool([player(0, []), player(1, [])])).toEqual([]);
  });

  it('gives the same assignment for the same seed', () => {
    const first = sharedAssignment(7, 123456789);
    const second = sharedAssignment(7, 123456789);
    expect([...first.entries()]).toEqual([...second.entries()]);
    expect(first.size).toBe(7);
  });

  it('gives a different assignment for another seed', () => {
    const first = [...sharedAssignment(12, 1).entries()];
    const second = [...sharedAssignment(12, 2).entries()];
    expect(first).not.toEqual(second);
  });
});
