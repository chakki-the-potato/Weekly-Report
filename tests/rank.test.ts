import { describe, expect, it } from 'vitest';
import { nextRankOf, rankOf } from '../src/game/rank';

describe('rank', () => {
  it('starts every score at intern', () => {
    expect(rankOf(0).key).toBe('intern');
    expect(rankOf(9999).key).toBe('intern');
  });

  it('promotes exactly at the minimum score of a tier', () => {
    expect(rankOf(10000).key).toBe('staff');
    expect(rankOf(799999).key).toBe('vicePresident');
    expect(rankOf(800000).key).toBe('ceo');
    expect(rankOf(10000000).key).toBe('ceo');
  });

  it('points at the next tier until the top', () => {
    expect(nextRankOf(0)).toEqual({ key: 'staff', minScore: 10000 });
    expect(nextRankOf(9999)).toEqual({ key: 'staff', minScore: 10000 });
    expect(nextRankOf(10000)).toEqual({ key: 'seniorStaff', minScore: 25000 });
    expect(nextRankOf(799999)).toEqual({ key: 'ceo', minScore: 800000 });
    expect(nextRankOf(800000)).toBeNull();
  });
});
