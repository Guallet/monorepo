import type { Transaction } from '@guallet/api-react';
import { sumAmounts } from '../../../utils/sumAmounts';
import type { Period } from './period';

type Item = Pick<Transaction, 'amount' | 'categoryId' | 'currency' | 'date'>;

/** The day picked for a period, which is in the user's time zone. */
const periodDay = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

/**
 * The day of a transaction. The API filters by UTC day, and banks give days
 * without a time, so the local one could be outside the period.
 */
const transactionDay = (date: Date) =>
  Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

export function isCategorisedSpending({ amount, categoryId }: Item): boolean {
  return amount < 0 && !!categoryId;
}

/** Categorised spending in one currency, largest first, as positive amounts. */
export function spendingByCategory(
  transactions: readonly Item[],
  currency: string,
): { categoryId: string; amount: number }[] {
  const byCategory = new Map<string, number[]>();
  for (const item of transactions) {
    if (item.currency !== currency || !isCategorisedSpending(item)) continue;
    const id = item.categoryId!;
    const bucket = byCategory.get(id);
    if (bucket) bucket.push(-item.amount);
    else byCategory.set(id, [-item.amount]);
  }
  return Array.from(byCategory, ([categoryId, amounts]) => ({
    categoryId,
    amount: sumAmounts(amounts, currency),
  })).sort((a, b) => b.amount - a.amount);
}

export type MonthInAndOut = {
  /** The first day of the month, in the user's time zone. */
  month: Date;
  income: number;
  spending: number;
};

/** Income and spending per month in one currency, oldest first. */
export function monthlyInAndOut(
  transactions: readonly Item[],
  currency: string,
): MonthInAndOut[] {
  const months = new Map<number, number[]>();
  for (const { amount, currency: itemCurrency, date } of transactions) {
    if (itemCurrency !== currency) continue;
    const month = new Date(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      1,
    ).getTime();
    const bucket = months.get(month);
    if (bucket) bucket.push(amount);
    else months.set(month, [amount]);
  }
  return Array.from(months, ([month, amounts]) => ({
    month: new Date(month),
    income: sumAmounts(
      amounts.filter((amount) => amount > 0),
      currency,
    ),
    spending: Math.abs(
      sumAmounts(
        amounts.filter((amount) => amount < 0),
        currency,
      ),
    ),
  })).sort((a, b) => a.month.getTime() - b.month.getTime());
}

export type TrendPoint = {
  /** Where the day is in the period, from 0 to 1. */
  position: number;
  /** Money in minus money out since the period started. */
  balance: number;
};

/** How the money in one currency moved, from the first to the last day. */
export function balanceTrend(
  transactions: readonly Item[],
  currency: string,
  { startDate, endDate }: Period,
): TrendPoint[] {
  const start = periodDay(startDate);
  // The balance of a day counts at its end, so a one-day period has a length.
  const dayLength = 24 * 60 * 60 * 1000;
  const length = periodDay(endDate) + dayLength - start;
  const days = new Map<number, number[]>();
  for (const item of transactions) {
    if (item.currency !== currency) continue;
    const day = transactionDay(item.date);
    const bucket = days.get(day);
    if (bucket) bucket.push(item.amount);
    else days.set(day, [item.amount]);
  }

  const points: TrendPoint[] = [{ position: 0, balance: 0 }];
  let balance = 0;
  for (const [day, amounts] of [...days].sort(([a], [b]) => a - b)) {
    balance = sumAmounts([balance, ...amounts], currency);
    const position = (day + dayLength - start) / length;
    points.push({ position: Math.min(1, Math.max(0, position)), balance });
  }
  if (points.at(-1)!.position < 1) points.push({ position: 1, balance });
  return points;
}
