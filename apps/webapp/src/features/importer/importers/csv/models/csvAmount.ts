import {
  AmbiguousAmountError,
  type AmountFormat,
  Currency,
  parseAmount,
} from '@guallet/money';

/** Why the amounts of a CSV column can't be imported. */
export type AmountIssue = 'invalid' | 'ambiguous';

/** Reads an amount of the CSV like the API does, or null if it can't be read. */
export function readCsvAmount(
  value: unknown,
  format: AmountFormat | null,
  currencyCode?: string,
): number | null {
  try {
    return parseAmount(String(value ?? ''), {
      format: format ?? undefined,
      currency: currencyCode ? Currency.fromISOCode(currencyCode) : undefined,
    });
  } catch {
    return null;
  }
}

/**
 * Checks the amounts of a CSV column. Ambiguous amounts are looked for in every
 * row, as choosing a format fixes them. For the rest, a sample is enough to
 * tell whether the column has amounts.
 */
export function findAmountIssue(
  values: unknown[],
  format: AmountFormat | null,
  sampleSize: number,
): AmountIssue | null {
  let issue: AmountIssue | null = null;
  for (const [index, value] of values.entries()) {
    try {
      parseAmount(String(value ?? ''), { format: format ?? undefined });
    } catch (error) {
      if (error instanceof AmbiguousAmountError) return 'ambiguous';
      if (index < sampleSize) issue = 'invalid';
    }
  }
  return issue;
}
