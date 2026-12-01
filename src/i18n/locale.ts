export type Locale = 'ko' | 'en';

export const LOCALES: readonly Locale[] = ['ko', 'en'];

const STORAGE_KEY = 'weekly-report.locale.v1';
const KOREAN_LANGUAGE = 'ko';
const SUBTAG_SEPARATOR = '-';

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale: Locale) => locale === value);
}

export function detectLocale(systemLanguage: string): Locale {
  const language = systemLanguage.toLowerCase().split(SUBTAG_SEPARATOR)[0];
  return language === KOREAN_LANGUAGE ? 'ko' : 'en';
}

export function loadLocale(): Locale {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return isLocale(stored) ? stored : detectLocale(window.navigator.language);
}

export function saveLocale(locale: Locale): void {
  window.localStorage.setItem(STORAGE_KEY, locale);
}
