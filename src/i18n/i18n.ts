import type { Locale } from './locale';
import { translate, type MessageKey, type MessageParams } from './messages';

const NUMBER_LOCALES: Readonly<Record<Locale, string>> = { ko: 'ko-KR', en: 'en-US' };

let current: Locale = 'ko';

export function setLocale(locale: Locale): void {
  current = locale;
}

export function currentLocale(): Locale {
  return current;
}

export function t(key: MessageKey, params?: MessageParams): string {
  return translate(current, key, params);
}

export function formatNumber(value: number): string {
  return value.toLocaleString(NUMBER_LOCALES[current]);
}
