import { describe, expect, it } from 'vitest';
import { detectLocale } from '../src/i18n/locale';
import { en } from '../src/i18n/messages-en';
import { ko } from '../src/i18n/messages-ko';
import { translate } from '../src/i18n/messages';

describe('detectLocale', () => {
  it('picks Korean for a Korean system language', () => {
    expect(detectLocale('ko-KR')).toBe('ko');
    expect(detectLocale('ko')).toBe('ko');
    expect(detectLocale('KO-kr')).toBe('ko');
  });

  it('picks English for every other language', () => {
    expect(detectLocale('en-US')).toBe('en');
    expect(detectLocale('ja-JP')).toBe('en');
    expect(detectLocale('kok-IN')).toBe('en');
    expect(detectLocale('')).toBe('en');
  });
});

describe('translate', () => {
  it('fills placeholders in the chosen language', () => {
    expect(translate('ko', 'bestScore', { score: '1,024' })).toBe('최고 점수 1,024');
    expect(translate('en', 'bestScore', { score: '1,024' })).toBe('Best score 1,024');
  });

  it('refuses to leave a placeholder unfilled', () => {
    expect(() => translate('en', 'bestScore')).toThrow('{score}');
  });

  it('uses the same placeholders in both languages', () => {
    const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(ko) as (keyof typeof ko)[]) {
      expect(placeholders(en[key]), key).toEqual(placeholders(ko[key]));
    }
  });
});
