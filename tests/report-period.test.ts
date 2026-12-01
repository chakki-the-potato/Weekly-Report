import { describe, expect, it } from 'vitest';
import { currentWeekLabel } from '../src/ui/report-period';

describe('currentWeekLabel', () => {
  it('labels the Monday to Friday of the current week', () => {
    expect(currentWeekLabel(new Date(2026, 10, 30), 'ko')).toBe('2026. 11. 30. ~ 12. 4.');
    expect(currentWeekLabel(new Date(2026, 11, 3), 'ko')).toBe('2026. 11. 30. ~ 12. 4.');
  });

  it('treats Sunday as the end of the week that started on Monday', () => {
    expect(currentWeekLabel(new Date(2026, 11, 6), 'ko')).toBe('2026. 11. 30. ~ 12. 4.');
  });

  it('writes the week in English order for the English locale', () => {
    expect(currentWeekLabel(new Date(2026, 11, 3), 'en')).toBe('Nov 30 – Dec 4, 2026');
  });
});
