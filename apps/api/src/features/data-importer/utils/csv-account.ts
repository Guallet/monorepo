import type { CsvRowData } from '../dto/csv-import-request.dto';

/** The key of the account mapping for the rows without an account. */
export const DEFAULT_ACCOUNT_KEY = 'default';

/** The key of the account mapping of a row. Only spaces is no account. */
export function getAccountKey(row: CsvRowData, accountColumn: string): string {
  const value = String(row[accountColumn] ?? '');
  return value.trim() ? value : DEFAULT_ACCOUNT_KEY;
}

/**
 * Whether some rows have no account and others one with the name "default".
 * Both have the same key, so they would end up in the same account.
 */
export function hasAmbiguousDefaultAccount(
  rows: CsvRowData[],
  accountColumn: string,
): boolean {
  if (!accountColumn) return false;
  const isDefault = (row: CsvRowData) =>
    row[accountColumn] === DEFAULT_ACCOUNT_KEY;
  return (
    rows.some(isDefault) &&
    rows.some(
      (row) =>
        !isDefault(row) &&
        getAccountKey(row, accountColumn) === DEFAULT_ACCOUNT_KEY,
    )
  );
}
