import type { MonthlyReportCurrencyDto } from '@guallet/api-client';
import {
  addDecimalStrings,
  type DecimalAmount,
  toDecimalAmount,
} from './decimalAmounts';

export type ReportView = 'spending' | 'income' | 'cashflow';
export type ReportPeriod = { year: number; month: number };
export type ReportCategory = {
  id: string;
  name: string;
  /** Numeric total for sorting, shares and chart geometry. */
  amount: number;
  /** Exact total for display. */
  exactAmount: DecimalAmount;
  directAmount: number;
  exactDirectAmount: DecimalAmount;
  children: ReportCategory[];
};

export function previousMonth(now = new Date()): ReportPeriod {
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export function shiftMonth(period: ReportPeriod, offset: number): ReportPeriod {
  const date = new Date(Date.UTC(period.year, period.month - 1 + offset, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export function periodLabel(period: ReportPeriod, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(period.year, period.month - 1, 1)));
}

/** Malformed category cycles must never lead to recursive chart rendering. */
function hasParentCycle(
  report: MonthlyReportCurrencyDto,
  id: string,
  parentId: string | null,
): boolean {
  const ancestors = new Set<string>([id]);
  let next = parentId;
  while (next) {
    if (ancestors.has(next)) return true;
    ancestors.add(next);
    const current = next;
    next =
      report.categories.find((category) => category.categoryId === current)
        ?.parentId ?? null;
  }
  return false;
}

/** Direct totals occur once; each parent includes its descendants once. */
export function reportCategories(
  report: MonthlyReportCurrencyDto,
  view: 'income' | 'spending',
): ReportCategory[] {
  const nodes = new Map<string, ReportCategory>();
  for (const row of report.categories) {
    const exact = toDecimalAmount(
      view === 'income' ? row.income : row.expenses,
    );
    const amount = Number(exact);
    const id = row.categoryId ?? 'untagged';
    nodes.set(id, {
      id,
      name: row.categoryName,
      amount,
      exactAmount: exact,
      directAmount: amount,
      exactDirectAmount: exact,
      children: [],
    });
  }
  const roots: ReportCategory[] = [];
  for (const row of report.categories) {
    const node = nodes.get(row.categoryId ?? 'untagged');
    if (!node) continue;
    const parent = row.parentId && nodes.get(row.parentId);
    if (parent && !hasParentCycle(report, node.id, row.parentId))
      parent.children.push(node);
    else roots.push(node);
  }
  // Sums descendants as decimal strings so a rollup is never rounded.
  function total(node: ReportCategory): DecimalAmount {
    let exact = node.exactDirectAmount;
    const children: ReportCategory[] = [];
    for (const child of node.children) {
      const childExact = total(child);
      if (child.amount <= 0) continue;
      exact = addDecimalStrings(exact, childExact);
      children.push(child);
    }
    children.sort((a, b) => b.amount - a.amount);
    node.children = children;
    node.amount = Number(exact);
    node.exactAmount = exact;
    return exact;
  }
  for (const root of roots) total(root);
  return roots
    .filter((node) => node.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}

export function categoryDetails(category: ReportCategory): ReportCategory[] {
  const rows = [...category.children];
  if (category.directAmount > 0) {
    rows.push({
      id: `${category.id}-direct`,
      name: `Directly in ${category.name}`,
      amount: category.directAmount,
      exactAmount: category.exactDirectAmount,
      directAmount: category.directAmount,
      exactDirectAmount: category.exactDirectAmount,
      children: [],
    });
  }
  return rows.sort((a, b) => b.amount - a.amount);
}
