import { Currency, InvalidCurrencyError } from '@guallet/money/node';
import {
  absDecimal,
  addDecimals,
  decimalSign,
  subtractDecimals,
  trimDecimal,
} from './decimal-amounts';
import type { MonthlyReportCurrencyDto } from './dto/monthly-report.dto';

type ReportCategory = { id: string; name: string; parentId?: string | null };
type ReportTransaction = {
  amount: number | string;
  currency: string;
  categoryId: string | null;
};

/** Expand selections only through the user-owned category tree. */
export function selectedCategoryIds(
  categories: ReportCategory[],
  selected: string[],
): string[] {
  const ids = new Set(
    categories
      .filter((category) => selected.includes(category.id))
      .map((category) => category.id),
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const category of categories) {
      if (
        category.parentId &&
        ids.has(category.parentId) &&
        !ids.has(category.id)
      ) {
        ids.add(category.id);
        changed = true;
      }
    }
  }
  return [...ids];
}

/** Resolve a stored code, or null when the money library does not support it. */
function supportedCurrency(code: string): Currency | null {
  try {
    return Currency.fromISOCode(code);
  } catch (error) {
    if (error instanceof InvalidCurrencyError) return null;
    throw error;
  }
}

type CategoryRow = MonthlyReportCurrencyDto['categories'][number];
type CurrencyGroup = {
  dto: MonthlyReportCurrencyDto;
  rows: Map<string | null, CategoryRow>;
};

/**
 * Gross inflows/outflows cannot be inferred from a category's net balance.
 * Totals are summed exactly from the stored decimal strings, matching the
 * money-flow report. Transactions in unsupported currencies are skipped and
 * reported through `onUnsupportedCurrency`, so one bad record cannot hide
 * every other group.
 */
export function aggregateMonthlyReport(
  categories: ReportCategory[],
  transactions: ReportTransaction[],
  onUnsupportedCurrency?: (code: string) => void,
): MonthlyReportCurrencyDto[] {
  const ownedIds = new Set(categories.map((category) => category.id));
  // Resolving a currency builds Intl formatters, so do it once per code.
  const currencies = new Map<string, Currency | null>();
  const groups = new Map<string, CurrencyGroup>();

  for (const transaction of transactions) {
    const currency = cachedCurrency(currencies, transaction.currency);
    if (!currency) {
      onUnsupportedCurrency?.(transaction.currency);
      continue;
    }
    let group = groups.get(currency.code);
    if (!group) {
      group = createGroup(currency.code, categories, ownedIds);
      groups.set(currency.code, group);
    }
    addTransaction(group, transaction);
  }

  return [...groups.values()]
    .map(({ dto }) => ({
      ...dto,
      income: trimDecimal(dto.income),
      expenses: trimDecimal(dto.expenses),
      net: trimDecimal(subtractDecimals(dto.income, dto.expenses)),
      categories: dto.categories.map((row) => ({
        ...row,
        income: trimDecimal(row.income),
        expenses: trimDecimal(row.expenses),
      })),
    }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
}

function cachedCurrency(
  cache: Map<string, Currency | null>,
  code: string,
): Currency | null {
  let currency = cache.get(code);
  if (currency === undefined) {
    currency = supportedCurrency(code);
    cache.set(code, currency);
  }
  return currency;
}

function emptyRow(
  categoryId: string | null,
  categoryName: string,
  parentId: string | null,
): CategoryRow {
  return {
    categoryId,
    categoryName,
    parentId,
    income: '0',
    expenses: '0',
    transactionCount: 0,
  };
}

function createGroup(
  currency: string,
  categories: ReportCategory[],
  ownedIds: Set<string>,
): CurrencyGroup {
  const rows = new Map<string | null, CategoryRow>();
  for (const category of categories) {
    const parentId =
      category.parentId && ownedIds.has(category.parentId)
        ? category.parentId
        : null;
    rows.set(category.id, emptyRow(category.id, category.name, parentId));
  }
  return {
    dto: {
      currency,
      income: '0',
      expenses: '0',
      net: '0',
      transactionCount: 0,
      categories: [...rows.values()],
    },
    rows,
  };
}

function addTransaction(
  group: CurrencyGroup,
  transaction: ReportTransaction,
): void {
  // Unknown or foreign category ids are reported as Untagged.
  const categoryId =
    transaction.categoryId && group.rows.has(transaction.categoryId)
      ? transaction.categoryId
      : null;
  let row = group.rows.get(categoryId);
  if (!row) {
    row = emptyRow(null, 'Untagged', null);
    group.rows.set(null, row);
    group.dto.categories.push(row);
  }

  const sign = decimalSign(transaction.amount);
  const magnitude = absDecimal(transaction.amount);
  if (sign > 0) {
    row.income = addDecimals(row.income, magnitude);
    group.dto.income = addDecimals(group.dto.income, magnitude);
  } else if (sign < 0) {
    row.expenses = addDecimals(row.expenses, magnitude);
    group.dto.expenses = addDecimals(group.dto.expenses, magnitude);
  }
  row.transactionCount++;
  group.dto.transactionCount++;
}
