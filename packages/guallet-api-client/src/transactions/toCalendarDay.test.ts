import { describe, expect, it } from 'vitest';
import { toCalendarDay } from './transactions.api';

describe('toCalendarDay', () => {
  it('sends the local calendar day, not the UTC instant', () => {
    // Local midnight; east of UTC this instant is still the previous UTC day.
    expect(toCalendarDay(new Date(2026, 11, 1))).toBe('2026-12-01');
    expect(toCalendarDay(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('pads single-digit months and days', () => {
    expect(toCalendarDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
