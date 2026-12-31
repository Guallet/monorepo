import { afterEach, expect, it, vi } from 'vitest';
import { fromApiDate, toApiDate } from './subscriptionForm';

afterEach(() => vi.unstubAllEnvs());

it.each(['America/New_York', 'UTC', 'Europe/Madrid'])(
  'keeps the day of a saved start date in %s',
  (timeZone) => {
    vi.stubEnv('TZ', timeZone);

    for (const saved of ['2026-01-05', '2026-01-05T00:00:00.000Z']) {
      expect(fromApiDate(saved)).toEqual(new Date(2026, 0, 5));
      expect(toApiDate(fromApiDate(saved))).toBe('2026-01-05');
    }
  },
);
