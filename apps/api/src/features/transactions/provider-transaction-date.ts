const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;

function isCalendarDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Parses a transaction date returned by a banking provider.
 *
 * Date-only values (`YYYY-MM-DD`) are stored at midnight UTC, matching the
 * Nordigen importer, so a transaction dated today is never in the future.
 * Datetimes must carry an explicit offset so the stored instant does not
 * depend on the server's time zone. Returns `null` for anything else.
 */
export function parseProviderTransactionDate(
  value: string | null | undefined,
): Date | null {
  if (!value) return null;

  const dateOnly = DATE_ONLY.exec(value);
  if (dateOnly) {
    const [year, month, day] = dateOnly.slice(1, 4).map(Number);
    return isCalendarDate(year, month, day)
      ? new Date(Date.UTC(year, month - 1, day))
      : null;
  }

  const dateTime = DATE_TIME.exec(value);
  if (!dateTime) return null;
  const [year, month, day] = dateTime.slice(1, 4).map(Number);
  if (!isCalendarDate(year, month, day)) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
