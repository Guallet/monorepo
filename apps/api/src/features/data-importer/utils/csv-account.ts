import type { CsvRowData } from '../dto/csv-import-request.dto';

/** The key of the account mapping for the rows without an account. */
export const DEFAULT_ACCOUNT_KEY = 'default';

/** The key of the account mapping of a row. Only spaces is no account. */
export function getAccountKey(row: CsvRowData, accountColumn: string): string {
  const value = String(row[accountColumn] ?? '');
  return value.trim() ? value : DEFAULT_ACCOUNT_KEY;
}
