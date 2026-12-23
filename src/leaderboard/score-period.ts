export type ScorePeriod = 'week' | 'all';

export const SCORE_PERIODS: readonly ScorePeriod[] = ['week', 'all'];

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const KST_OFFSET_MS = 9 * HOUR_MS;
const DAYS_PER_WEEK = 7;
const EPOCH_DAYS_AFTER_MONDAY = 3;

/** The latest Monday 00:00 in Korea, where the weekly ranking starts over. */
export function weekStart(now: number): Date {
  const day = Math.floor((now + KST_OFFSET_MS) / DAY_MS);
  const daysAfterMonday = (day + EPOCH_DAYS_AFTER_MONDAY) % DAYS_PER_WEEK;
  return new Date((day - daysAfterMonday) * DAY_MS - KST_OFFSET_MS);
}
