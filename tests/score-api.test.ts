import { describe, expect, it } from 'vitest';
import { normalizeNickname, parseContentRangeCount, ScoreApiError } from '../src/leaderboard/score-api';

describe('normalizeNickname', () => {
  it('trims surrounding spaces', () => {
    expect(normalizeNickname('  김대리  ')).toBe('김대리');
    expect(normalizeNickname('   ')).toBe('');
  });

  it('cuts to twelve characters after trimming', () => {
    expect(normalizeNickname('  abcdefghijklmnop')).toBe('abcdefghijkl');
    expect(normalizeNickname('가나다라마바사아자차카타파하')).toBe('가나다라마바사아자차카타');
  });

  it('does not split a character made of two code units', () => {
    expect(normalizeNickname('😀'.repeat(13))).toBe('😀'.repeat(12));
  });
});

describe('parseContentRangeCount', () => {
  it('reads the total after the slash', () => {
    expect(parseContentRangeCount('0-0/42')).toBe(42);
    expect(parseContentRangeCount('*/0')).toBe(0);
  });

  it('rejects a missing or unknown total', () => {
    expect(() => parseContentRangeCount(null)).toThrow(ScoreApiError);
    expect(() => parseContentRangeCount('0-0/*')).toThrow(ScoreApiError);
  });
});
