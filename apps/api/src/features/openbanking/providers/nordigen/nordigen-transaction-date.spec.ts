import { parseNordigenTransactionDate } from './nordigen-transaction-date';

describe('parseNordigenTransactionDate', () => {
  const parse = (dates: {
    bookingDateTime?: string;
    bookingDate?: string;
    valueDate?: string;
  }) => parseNordigenTransactionDate(dates)?.toISOString() ?? null;

  it('uses the booking timestamp when present', () => {
    expect(
      parse({
        bookingDateTime: '2025-04-03T10:15:30+02:00',
        bookingDate: '2025-04-02',
      }),
    ).toBe('2025-04-03T08:15:30.000Z');
  });

  it('uses date-only bookings at midnight UTC', () => {
    expect(parse({ bookingDate: '2025-04-03' })).toBe(
      '2025-04-03T00:00:00.000Z',
    );
  });

  it('falls back to the booking date when the timestamp is invalid', () => {
    expect(
      parse({ bookingDateTime: 'not-a-date', bookingDate: '2025-04-03' }),
    ).toBe('2025-04-03T00:00:00.000Z');
  });

  it('falls back to the booking date when the timestamp has no offset', () => {
    expect(
      parse({
        bookingDateTime: '2025-04-03T10:15:30',
        bookingDate: '2025-04-03',
      }),
    ).toBe('2025-04-03T00:00:00.000Z');
  });

  it('falls back to the value date when no booking date is valid', () => {
    expect(parse({ bookingDate: '2025-02-30', valueDate: '2025-04-04' })).toBe(
      '2025-04-04T00:00:00.000Z',
    );
  });

  it.each([
    {},
    { bookingDateTime: '2025-04-03T10:15:30' },
    { bookingDateTime: '2025-02-30T10:15:30Z' },
    { bookingDate: '2025-02-30' },
    { bookingDateTime: 'not-a-date' },
    { valueDate: '2025-13-01' },
  ])('returns null for missing or invalid dates: %o', (dates) => {
    expect(parse(dates)).toBeNull();
  });
});
