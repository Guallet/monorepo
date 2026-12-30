import type { Transaction } from '@guallet/api-react';
import { isSameCurrency, sumMoney } from '@/utils/sumMoney';

type Item = Pick<Transaction, 'amount' | 'categoryId' | 'currency' | 'date'>;

export function isCategorisedSpending(transaction: Item): boolean {
  return transaction.amount < 0 && !!transaction.categoryId;
}

/** Categorised spending in one currency, largest first, as positive amounts. */
export function spendingByCategory(
  transactions: readonly Item[],
  currency: string,
): { categoryId: string; amount: number }[] {
  const amounts = new Map<string, number[]>();
  for (const transaction of transactions) {
    const { categoryId } = transaction;
    if (
      !isSameCurrency(transaction.currency, currency) ||
      !isCategorisedSpending(transaction) ||
      !categoryId
    ) {
      continue;
    }
    const values = amounts.get(categoryId) ?? [];
    values.push(-transaction.amount);
    amounts.set(categoryId, values);
  }
  return Array.from(amounts, ([categoryId, values]) => ({
    categoryId,
    amount: sumMoney(values, currency).amount,
  })).sort((a, b) => b.amount - a.amount);
}

/** Income and spending per month in one currency, oldest first. */
export function monthlyInAndOut(
  transactions: readonly Item[],
  currency: string,
): { date: Date; income: number; spending: number }[] {
  const months = new Map<string, { date: Date; amounts: number[] }>();
  for (const transaction of transactions) {
    if (!isSameCurrency(transaction.currency, currency)) continue;
    const date = new Date(transaction.date);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    const month = months.get(key) ?? { date, amounts: [] };
    month.amounts.push(transaction.amount);
    months.set(key, month);
  }
  return Array.from(months.values(), ({ date, amounts }) => ({
    date,
    income: sumMoney(
      amounts.filter((amount) => amount > 0),
      currency,
    ).amount,
    spending: sumMoney(
      amounts.filter((amount) => amount < 0),
      currency,
    ).abs().amount,
  })).sort((a, b) => a.date.getTime() - b.date.getTime());
}
