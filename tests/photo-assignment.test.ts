import { describe, expect, it } from 'vitest';
import { assignPhotos } from '../src/game/photo-assignment';

function seeded(seed: number): () => number {
  let state = seed;
  return (): number => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe('assignPhotos', () => {
  it('gives every photo its own level', () => {
    const assignment = assignPhotos(5, seeded(7));
    expect(assignment.size).toBe(5);
    expect(new Set(assignment.values()).size).toBe(5);
  });

  it('leaves the other levels on the default design', () => {
    const assignment = assignPhotos(3, seeded(7));
    const withoutPhoto = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].filter(
      (level: number) => !assignment.has(level),
    );
    expect(withoutPhoto).toHaveLength(8);
  });

  it('assigns nothing when there are no photos', () => {
    expect(assignPhotos(0, seeded(7)).size).toBe(0);
  });

  it('still finds a level for every photo when there are many', () => {
    expect(assignPhotos(12, seeded(3)).size).toBe(12);
  });
});
