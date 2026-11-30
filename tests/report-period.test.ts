import { describe, expect, it } from 'vitest';
import { currentWeekLabel } from '../src/ui/report-period';

describe('currentWeekLabel', () => {
  it('labels the Monday to Friday of the current week', () => {
    expect(currentWeekLabel(new Date(2026, 10, 30))).toBe('2026. 11. 30. ~ 12. 4.');
    expect(currentWeekLabel(new Date(2026, 11, 3))).toBe('2026. 11. 30. ~ 12. 4.');
  });

  it('treats Sunday as the end of the week that started on Monday', () => {
    expect(currentWeekLabel(new Date(2026, 11, 6))).toBe('2026. 11. 30. ~ 12. 4.');
  });
});
