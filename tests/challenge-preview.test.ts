import { describe, expect, it } from 'vitest';
import { readChallengeLocale, readChallengeScore } from '../src/ui/challenge-link';
import { challengePreview } from '../worker/challenge-preview';

describe('challenge preview', () => {
  it('returns null without a valid score', () => {
    expect(challengePreview('')).toBeNull();
    expect(challengePreview('?l=en')).toBeNull();
    expect(challengePreview('?s=0&l=ko')).toBeNull();
    expect(challengePreview('?s=abc')).toBeNull();
  });

  it('defaults to Korean when the locale is missing or invalid', () => {
    const expected = {
      title: '30,000점 · 대리 | 주간보고서인 척하는 합치기 게임',
      description: '동료가 도전장을 보냈습니다. 이 점수를 이길 수 있나요?',
      image: 'https://weekmemo.com/og/rank-seniorStaff-ko.png',
      url: 'https://weekmemo.com/?s=30000&l=ko',
    };
    expect(challengePreview('?s=30000')).toEqual(expected);
    expect(challengePreview('?s=30000&l=fr')).toEqual(expected);
  });

  it('builds the English preview', () => {
    expect(challengePreview('?s=30000&l=en')).toEqual({
      title: '30,000 points · Senior Associate | A merge game disguised as a weekly report',
      description: 'A coworker sent you a challenge. Can you beat this score?',
      image: 'https://weekmemo.com/og/rank-seniorStaff-en.png',
      url: 'https://weekmemo.com/?s=30000&l=en',
    });
  });

  it('points the url back at the same challenge', () => {
    const preview = challengePreview('?s=123456&l=en');
    expect(preview).not.toBeNull();
    const search = new URL(preview?.url ?? '').search;
    expect(readChallengeScore(search)).toBe(123456);
    expect(readChallengeLocale(search)).toBe('en');
  });
});
