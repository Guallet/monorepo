import { isCalendarDay, isFutureDay } from './calendar-day';

describe('isCalendarDay', () => {
  it.each(['2024-02-29', '1999-12-31'])('accepts %s', (day) => {
    expect(isCalendarDay(day)).toBe(true);
  });

  it.each([
    '2023-02-29',
    '2024-13-01',
    '0000-01-01',
    '2024-01-15T00:00:00Z',
    '15/01/2024',
    20240115,
    null,
  ])('rejects %s', (day) => {
    expect(isCalendarDay(day)).toBe(false);
  });
});

describe('isFutureDay', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows today in the time zones ahead of UTC', () => {
    vi.useFakeTimers({ now: new Date('2026-01-10T12:00:00Z') });

    expect(isFutureDay('2026-01-10')).toBe(false);
    expect(isFutureDay('2026-01-11')).toBe(false);
    expect(isFutureDay('2026-01-12')).toBe(true);
  });
});
