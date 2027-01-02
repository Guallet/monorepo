import type {
  AccountChartData,
  BalanceHistoryPoint,
} from '@guallet/api-client';

export interface TrendMonth {
  year: number;
  /** From 0 to 11, as in the API's charts. */
  month: number;
}

interface Trends {
  balanceHistory: BalanceHistoryPoint[];
  chart: AccountChartData[];
}

/**
 * The last months, oldest first. The current one is included. In UTC, as the
 * API stores the day of a transaction at midnight UTC.
 */
export function getLastMonths(count: number, today: Date): TrendMonth[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth() - (count - 1 - index),
        1,
      ),
    );
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
  });
}

export const getMonthLabel = ({ year, month }: TrendMonth): string =>
  new Date(year, month, 1).toLocaleDateString('en-GB', { month: 'short' });

/**
 * The balance at the end of each month. The API only has a point for days with
 * transactions, so a month without any keeps the balance of the one before, and
 * the months before the first one have the balance from before the period.
 */
export function getMonthEndBalances(
  months: TrendMonth[],
  { balanceHistory, chart }: Trends,
): (TrendMonth & { balance: number })[] {
  const points = [...balanceHistory].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const latest = points.at(-1);
  if (!latest) return [];
  const change = chart.reduce(
    (sum, { total_in, total_out }) => sum + total_in + total_out,
    0,
  );
  // Removes what adding decimals leaves behind, such as 0.30000000000000004.
  // Adding 0 turns -0 into 0.
  const opening = Math.round((latest.balance - change) * 1e6) / 1e6 + 0;

  return months.map((month) => {
    const key = `${month.year}-${String(month.month + 1).padStart(2, '0')}`;
    const last = points.findLast(({ date }) => date.slice(0, 7) <= key);
    return { ...month, balance: last?.balance ?? opening };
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
