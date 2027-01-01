import { RecurrenceCadence } from '@guallet/api-client';
import dayjs from 'dayjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { nextPaymentDateFrom } from './recurrence';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 2, 5, 15));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const next = (start: string, cadence: RecurrenceCadence) =>
  dayjs(nextPaymentDateFrom(start, cadence)).format('YYYY-MM-DD');

it.each([
  ['2000-01-06', RecurrenceCadence.WEEKLY, '2026-03-05'],
  ['2026-04-20', RecurrenceCadence.WEEKLY, '2026-04-20'],
  ['2026-02-27', RecurrenceCadence.WEEKLY, '2026-03-06'],
  ['2026-02-27', RecurrenceCadence.BIWEEKLY, '2026-03-13'],
  ['2025-12-04', RecurrenceCadence.QUARTERLY, '2026-06-04'],
  ['2024-02-29', RecurrenceCadence.YEARLY, '2027-02-28'],
])('from %s, %s, the next payment is on %s', (start, cadence, expected) => {
  expect(next(start, cadence)).toBe(expected);
});

it('counts a payment due today', () => {
  expect(next('2026-01-05', RecurrenceCadence.MONTHLY)).toBe('2026-03-05');
});

it('returns to the 31st after a shorter month', () => {
  expect(next('2026-01-31', RecurrenceCadence.MONTHLY)).toBe('2026-03-31');
});

it('keeps the day of a date sent with a time, west of UTC', () => {
  vi.stubEnv('TZ', 'America/New_York');
  expect(next('2026-04-20T00:00:00.000Z', RecurrenceCadence.MONTHLY)).toBe(
    '2026-04-20',
  );
});
