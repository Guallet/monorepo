import { expect, it } from 'vitest';
import {
  getLastMonths,
  getMonthEndBalances,
  getMonthlyInOut,
} from './accountTrends';

const months = getLastMonths(4, new Date(2027, 1, 28));

it('counts back over the start of a year', () => {
  expect(months).toEqual([
    { year: 2026, month: 10 },
    { year: 2026, month: 11 },
    { year: 2027, month: 0 },
    { year: 2027, month: 1 },
  ]);
});

it('keeps the last known balance in a month without transactions', () => {
  expect(
    getMonthEndBalances(months, [
      { date: '2027-02-03', balance: 40 },
      { date: '2026-12-01', balance: 10 },
      { date: '2026-12-30', balance: 20 },
    ]).map(({ month, balance }) => [month, balance]),
  ).toEqual([
    [11, 20],
    [0, 20],
    [1, 40],
  ]);
});

it('fills months without transactions and shows money out as positive', () => {
  expect(
    getMonthlyInOut(months, [
      { year: 2026, month: 11, total_in: 100, total_out: -30 },
      // The same month of another year.
      { year: 2025, month: 10, total_in: 7, total_out: -7 },
    ]).map(({ moneyIn, moneyOut }) => [moneyIn, moneyOut]),
  ).toEqual([
    [0, 0],
    [100, 30],
    [0, 0],
    [0, 0],
  ]);
});
