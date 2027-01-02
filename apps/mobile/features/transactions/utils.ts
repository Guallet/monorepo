import type { MoneyFormatOptions } from '@guallet/money';
import { formatMoney } from '@/utils/formatMoney';
import type { DateFormat } from '@guallet/api-client';
import type { Transaction } from '@guallet/api-react';
import { DateRangePreset } from './models';
import {
  formatPreferenceDate,
  parsePreferenceDate,
} from '@/utils/formatPreferenceDate';

export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

export function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

export function getDateRange(
  preset: Exclude<DateRangePreset, 'all' | 'custom'>,
  now = new Date(),
): { startDate: Date; endDate: Date } {
  const endDate = endOfDay(now);

  if (preset === 'today') {
    return { startDate: startOfDay(now), endDate };
  }

  if (preset === 'this-month') {
    return {
      startDate: startOfDay(new Date(now.getFullYear(), now.getMonth(), 1)),
      endDate,
    };
  }

  const startDate = startOfDay(new Date(now));
  startDate.setDate(startDate.getDate() - 29);
  return { startDate, endDate };
}

export function formatDateRange(
  startDate: Date | null,
  endDate: Date | null,
  dateFormat: DateFormat,
): string {
  if (!startDate || !endDate) return 'Date';
  return `${formatPreferenceDate(startDate, dateFormat)} – ${formatPreferenceDate(endDate, dateFormat)}`;
}

export function formatTransactionDate(
  date: Date,
  dateFormat: DateFormat,
): string {
  return formatPreferenceDate(date, dateFormat);
}

export function formatCurrency(
  amount: number,
  currency: string,
  options?: MoneyFormatOptions,
): string {
  return formatMoney(Math.abs(amount), currency, {
    locale: 'en-GB',
    ...options,
  });
}

export function groupTransactionsByDate(
  transactions: Transaction[],
  dateFormat: DateFormat,
): Array<{ title: string; data: Transaction[] }> {
  const grouped = new Map<string, Transaction[]>();

  for (const transaction of transactions) {
    // Transactions are stored by UTC day: the local one can be the day before.
    const day = parsePreferenceDate(transaction.date);
    const key = [day.getFullYear(), day.getMonth(), day.getDate()].join('-');
    const current = grouped.get(key) ?? [];
    current.push(transaction);
    grouped.set(key, current);
  }

  return Array.from(grouped.entries()).map(([key, data]) => ({
    title: formatTransactionDate(
      new Date(
        Number(key.split('-')[0]),
        Number(key.split('-')[1]),
        Number(key.split('-')[2]),
      ),
      dateFormat,
    ),
    data,
  }));
}
