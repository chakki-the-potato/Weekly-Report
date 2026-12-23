import { describe, expect, it } from 'vitest';
import { weekStart } from '../src/leaderboard/score-period';

const MONDAY_KST = '2026-12-20T15:00:00.000Z';

describe('weekStart', () => {
  it('finds the Monday midnight in Korea for a day inside the week', () => {
    expect(weekStart(Date.parse('2026-12-23T05:00:00Z')).toISOString()).toBe(MONDAY_KST);
  });

  it('starts over exactly at Monday 00:00 in Korea', () => {
    expect(weekStart(Date.parse(MONDAY_KST)).toISOString()).toBe(MONDAY_KST);
    expect(weekStart(Date.parse(MONDAY_KST) - 1).toISOString()).toBe('2026-12-13T15:00:00.000Z');
  });

  it('keeps Sunday night in Korea in the same week', () => {
    expect(weekStart(Date.parse('2026-12-27T14:59:59Z')).toISOString()).toBe(MONDAY_KST);
  });
});
