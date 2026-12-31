import type { CategoryDataRowDto } from '@guallet/api-client';
import { Currency, ISO4217Currencies, Money } from '@guallet/money';

export interface CashFlowCurrency {
  currency: string;
  rows: CategoryDataRowDto[];
  /** The total of each month, from January to December. */
  totals: string[];
}

/**
 * One table per currency, because their amounts can't be added up. The user's
 * default currency goes first. With several, each only has the categories used
 * with it.
 */
export function getCashFlowCurrencies(
  rows: CategoryDataRowDto[],
  defaultCurrency: string,
): CashFlowCurrency[] {
  const currencies = [...new Set(rows.map(({ currency }) => currency))].sort(
    (a, b) =>
      Number(b === defaultCurrency) - Number(a === defaultCurrency) ||
      a.localeCompare(b),
  );

  return currencies.map((currency) => {
    const currencyRows = rows.filter((row) => row.currency === currency);
    return {
      currency,
      rows:
        currencies.length > 1
          ? currencyRows.filter((row) => row.totalTransactions > 0)
          : currencyRows,
      totals: Array.from({ length: 12 }, (_, month) =>
        sumDecimals(currencyRows.map(({ values }) => values[month])),
      ),
    };
  });
}

/** Adds decimals written as text without the error of adding floats. */
function sumDecimals(values: string[]): string {
  const scale = values.reduce(
    (most, value) => Math.max(most, value.split('.')[1]?.length ?? 0),
    0,
  );
  const units = values.reduce((sum, value) => {
    const [whole, fraction = ''] = value.split('.');
    return sum + BigInt(whole + fraction.padEnd(scale, '0'));
  }, 0n);
  return `${units}e-${scale}`;
}

export function formatCashFlowAmount(value: string, currency: string): string {
  // Synced transactions can have a code the app doesn't know.
  if (!Object.hasOwn(ISO4217Currencies, currency)) {
    return `${Number(value)} ${currency}`.trim();
  }
  return Money.formatDecimal(
    value as `${number}`,
    Currency.fromISOCode(currency),
  );
}
