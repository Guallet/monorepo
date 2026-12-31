import { describe, expect, it } from 'vitest';
import { getPeriod, PERIOD_OPTIONS, type PeriodId } from './period';
import {
  balanceTrend,
  monthlyInAndOut,
  spendingByCategory,
} from './periodBreakdown';

const day = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');

describe('getPeriod', () => {
  it.each<[PeriodId, string, string]>([
    ['last7Days', '2027-2-22', '2027-2-28'],
    ['last30Days', '2027-1-30', '2027-2-28'],
    ['monthToDate', '2027-2-1', '2027-2-28'],
    ['lastMonth', '2027-1-1', '2027-1-31'],
    ['quarterToDate', '2027-1-1', '2027-2-28'],
    ['last12Months', '2026-3-1', '2027-2-28'],
    ['yearToDate', '2027-1-1', '2027-2-28'],
    ['lastYear', '2026-1-1', '2026-12-31'],
  ])('%s goes from %s to %s', (id, start, end) => {
    const period = getPeriod(id, new Date(2027, 1, 28));
    expect([day(period.startDate), day(period.endDate)]).toEqual([start, end]);
  });

  it('crosses years', () => {
    const { startDate, endDate } = getPeriod(
      'lastMonth',
      new Date(2027, 0, 31),
    );
    expect([day(startDate), day(endDate)]).toEqual(['2026-12-1', '2026-12-31']);
    expect(PERIOD_OPTIONS).toHaveLength(8);
  });
});

const item = (
  amount: number,
  date: Date,
  { categoryId = null as string | null, currency = 'GBP' } = {},
) => ({ amount, categoryId, currency, date });

describe('period breakdown', () => {
  it('adds the categorised spending of one currency', () => {
    const date = new Date(2027, 0, 1);
    expect(
      spendingByCategory(
        [
          item(-0.1, date, { categoryId: 'food' }),
          item(-0.2, date, { categoryId: 'food' }),
          item(-5, date, { categoryId: 'fun' }),
          item(9, date, { categoryId: 'fun' }),
          item(-7, date),
          item(-7, date, { categoryId: 'fun', currency: 'EUR' }),
        ],
        'GBP',
      ),
    ).toEqual([
      { categoryId: 'fun', amount: 5 },
      { categoryId: 'food', amount: 0.3 },
    ]);
  });

  it('separates income from spending in each month', () => {
    expect(
      monthlyInAndOut(
        [
          item(-1.1, new Date('2027-02-01T00:00:00Z')),
          item(-2.2, new Date('2027-02-28T23:59:59Z')),
          item(100, new Date('2026-02-09')),
          item(1, new Date('2027-02-09'), { currency: 'EUR' }),
        ],
        'GBP',
      ),
    ).toEqual([
      { month: new Date(2026, 1, 1), income: 100, spending: 0 },
      { month: new Date(2027, 1, 1), income: 0, spending: 3.3 },
    ]);
  });

  it('adds up the balance day by day until the end of the period', () => {
    const period = {
      label: '',
      startDate: new Date(2027, 0, 1),
      endDate: new Date(2027, 0, 4),
    };
    expect(
      balanceTrend(
        [
          item(-30, new Date('2027-01-03')),
          item(100, new Date('2027-01-01')),
          item(-0.5, new Date('2027-01-01T23:00:00Z')),
        ],
        'GBP',
        period,
      ),
    ).toEqual([
      { position: 0, balance: 0 },
      { position: 0.25, balance: 99.5 },
      { position: 0.75, balance: 69.5 },
      { position: 1, balance: 69.5 },
    ]);
  });
});
