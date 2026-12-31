import type { AccountMapping, CsvRowData } from '@guallet/api-client';

/** The key the API uses for the rows that don't name an account. */
export const DEFAULT_ACCOUNT_KEY = 'default';

/** The key of the account of a row, like the API reads it. */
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

/** The keys of all the accounts the rows need, without duplicates. */
export function getAccountKeys(
  rows: CsvRowData[],
  accountColumn: string,
): string[] {
  return [...new Set(rows.map((row) => getAccountKey(row, accountColumn)))];
}

/**
 * The account mappings to send to the API. Accounts that were not matched with
 * an existing one are created, so every row has a destination.
 */
export function buildAccountMappings(
  accountKeys: string[],
  selectedAccounts: Record<
    string,
    { id: string; name: string } | null | undefined
  >,
  defaultAccountName: string,
): Record<string, AccountMapping> {
  return Object.fromEntries(
    accountKeys.map((key) => {
      const name = key === DEFAULT_ACCOUNT_KEY ? defaultAccountName : key;
      const account = selectedAccounts[key];
      return [
        key,
        account
          ? { id: account.id, name: account.name || name, shouldCreate: false }
          : { name, shouldCreate: true },
      ];
    }),
  );
}
