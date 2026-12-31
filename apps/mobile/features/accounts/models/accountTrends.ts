import type {
  AccountChartData,
  BalanceHistoryPoint,
} from '@guallet/api-client';

export interface TrendMonth {
  year: number;
  /** From 0 to 11, as in the API's charts. */
  month: number;
}

/** The last months, oldest first. The current one is included. */
export function getLastMonths(count: number, today: Date): TrendMonth[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(
      today.getFullYear(),
      today.getMonth() - (count - 1 - index),
      1,
    );
    return { year: date.getFullYear(), month: date.getMonth() };
  });
}

export const getMonthLabel = ({ year, month }: TrendMonth): string =>
  new Date(year, month, 1).toLocaleDateString('en-GB', { month: 'short' });

/**
 * The balance at the end of each month. The API only has a point for days with
 * transactions, so a month without any keeps the balance of the one before.
 */
export function getMonthEndBalances(
  months: TrendMonth[],
  history: BalanceHistoryPoint[],
): (TrendMonth & { balance: number })[] {
  const points = [...history].sort((a, b) => a.date.localeCompare(b.date));
  return months.flatMap((month) => {
    const key = `${month.year}-${String(month.month + 1).padStart(2, '0')}`;
    const last = points.findLast(({ date }) => date.slice(0, 7) <= key);
    return last ? [{ ...month, balance: last.balance }] : [];
  });
}

/** Totals per month. Money out is positive, to compare it with money in. */
export function getMonthlyInOut(
  months: TrendMonth[],
  chart: AccountChartData[],
): (TrendMonth & { moneyIn: number; moneyOut: number })[] {
  return months.map((month) => {
    const totals = chart.find(
      (item) => item.year === month.year && item.month === month.month,
    );
    return {
      ...month,
      moneyIn: Math.abs(totals?.total_in ?? 0),
      moneyOut: Math.abs(totals?.total_out ?? 0),
    };
  });
}
