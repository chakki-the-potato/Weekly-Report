import type { Locale } from '../i18n/locale';

const DAYS_PER_WEEK = 7;
const MONDAY_OFFSET = 6;
const ENGLISH_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

function koreanDay(date: Date): string {
  return `${date.getMonth() + 1}. ${date.getDate()}.`;
}

const WEEK_FORMATS: Readonly<Record<Locale, (monday: Date, friday: Date) => string>> = {
  ko: (monday: Date, friday: Date): string =>
    `${monday.getFullYear()}. ${koreanDay(monday)} ~ ${koreanDay(friday)}`,
  en: (monday: Date, friday: Date): string =>
    `${ENGLISH_DAY.format(monday)} – ${ENGLISH_DAY.format(friday)}, ${friday.getFullYear()}`,
};

export function currentWeekLabel(today: Date, locale: Locale): string {
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + MONDAY_OFFSET) % DAYS_PER_WEEK));
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  return WEEK_FORMATS[locale](monday, friday);
}
