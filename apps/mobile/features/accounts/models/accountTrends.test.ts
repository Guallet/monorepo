import { afterEach, expect, it, vi } from 'vitest';
import {
  getLastMonths,
  getMonthEndBalances,
  getMonthlyInOut,
} from './accountTrends';

const months = getLastMonths(4, new Date(2027, 1, 28));

afterEach(() => vi.unstubAllEnvs());

it('counts back over the start of a year', () => {
  expect(months).toEqual([
    { year: 2026, month: 10 },
    { year: 2026, month: 11 },
    { year: 2027, month: 0 },
    { year: 2027, month: 1 },
  ]);
});

it('counts the months of the calendar of the user', () => {
  // The start of the day, which is in another month in UTC.
  vi.stubEnv('TZ', 'Europe/Madrid');
  const madrid = new Date('2027-02-01T00:00:00+01:00');
  expect(getLastMonths(1, madrid)).toEqual([{ year: 2027, month: 1 }]);
  // Already February in UTC, still January in Los Angeles.
  vi.stubEnv('TZ', 'America/Los_Angeles');
  const losAngeles = new Date('2027-01-31T17:00:00-08:00');
  expect(getLastMonths(1, losAngeles)).toEqual([{ year: 2027, month: 0 }]);
});

it('keeps the balance in the months without transactions', () => {
  expect(
    getMonthEndBalances(months, {
      balanceHistory: [
        { date: '2027-02-03', balance: 40.3 },
        { date: '2026-12-01', balance: 10 },
        { date: '2026-12-30', balance: 20 },
      ],
      chart: [
        { year: 2026, month: 11, total_in: 15.1, total_out: -0.1 },
        { year: 2027, month: 1, total_in: 20.3, total_out: 0 },
      ],
    }).map(({ month, balance }) => [month, balance]),
  ).toEqual([
    [10, 5],
    [11, 20],
    [0, 20],
    [1, 40.3],
  ]);
});

it('reconstructs December before a January expense and February deposit', () => {
  const balances = getMonthEndBalances(months.slice(1), {
    balanceHistory: [
      { date: '2027-01-05', balance: 70 },
      { date: '2027-02-11', balance: 120 },
    ],
    chart: [
      { year: 2027, month: 0, total_in: 0, total_out: -30 },
      { year: 2027, month: 1, total_in: 50, total_out: 0 },
    ],
  });
  expect(balances.map(({ balance }) => balance)).toEqual([100, 70, 120]);
});

it('has no balances without transactions', () => {
  const none = { balanceHistory: [], chart: [] };
  expect(getMonthEndBalances(months, none)).toEqual([]);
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
