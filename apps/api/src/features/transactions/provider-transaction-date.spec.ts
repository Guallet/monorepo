import { describe, expect, it } from 'vitest';
import { parseProviderTransactionDate } from './provider-transaction-date';

describe('parseProviderTransactionDate', () => {
  it('stores date-only values at midnight UTC', () => {
    expect(parseProviderTransactionDate('2026-10-01')?.toISOString()).toBe(
      '2026-10-01T00:00:00.000Z',
    );
  });

  it('keeps datetimes with an explicit offset', () => {
    expect(
      parseProviderTransactionDate('2026-10-01T23:30:00+02:00')?.toISOString(),
    ).toBe('2026-10-01T21:30:00.000Z');
    expect(
      parseProviderTransactionDate('2026-10-01T08:15:00.123Z')?.toISOString(),
    ).toBe('2026-10-01T08:15:00.123Z');
  });

  it.each([
    undefined,
    null,
    '',
    'not a date',
    '2026-02-30',
    '2026-13-01T10:00:00Z',
    '2026-10-01T10:00:00',
  ])('rejects %p', (value) => {
    expect(parseProviderTransactionDate(value)).toBeNull();
  });
});
