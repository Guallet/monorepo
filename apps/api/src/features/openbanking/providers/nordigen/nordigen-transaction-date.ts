import type { NordigenTransaction } from './types';

function utcCalendarDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const isValid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return isValid ? date : null;
}

function parseNordigenCalendarDate(value: string | undefined): Date | null {
  if (!value) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  return utcCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

function parseNordigenDateTime(value: string | undefined): Date | null {
  if (!value) return null;

  // Require an explicit offset so the instant does not depend on server time.
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.exec(
      value,
    );
  if (!match) return null;
  if (!utcCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]))) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Returns the date of a Nordigen transaction, or `null` when it has none.
 *
 * Each field is validated on its own, so an invalid `bookingDateTime` still
 * falls back to a valid `bookingDate`, then to `valueDate`. Date-only values
 * are read as midnight UTC.
 */
export function parseNordigenTransactionDate(
  transaction: Pick<
    NordigenTransaction,
    'bookingDate' | 'bookingDateTime' | 'valueDate'
  >,
): Date | null {
  return (
    parseNordigenDateTime(transaction.bookingDateTime) ??
    parseNordigenCalendarDate(transaction.bookingDate) ??
    parseNordigenCalendarDate(transaction.valueDate)
  );
}
