import { RecurrenceCadence, RecurringPaymentType } from '@guallet/api-client';
import { describe, expect, it } from 'vitest';
import { isIncome, monthlyAmount, monthlyTotals } from './monthlyTotals';

const item = (
  amount: number,
  currency = 'GBP',
  cadence = RecurrenceCadence.MONTHLY,
) => ({ amount, currency, cadence, type: RecurringPaymentType.SUBSCRIPTION });

describe('monthlyAmount', () => {
  it.each([
    [RecurrenceCadence.WEEKLY, 52],
    [RecurrenceCadence.BIWEEKLY, 26],
    [RecurrenceCadence.MONTHLY, 12],
    [RecurrenceCadence.QUARTERLY, 4],
    [RecurrenceCadence.YEARLY, 1],
  ])('averages a %s payment over the year', (cadence, expected) => {
    expect(monthlyAmount(item(12, 'GBP', cadence)).amount).toBe(expected);
  });
});

describe('monthlyTotals', () => {
  it('never adds different currencies together', () => {
    const totals = monthlyTotals(
      [item(5, 'EUR'), item(10), item(120, 'GBP', RecurrenceCadence.YEARLY)],
      'GBP',
    );
    expect(totals.map((total) => total.format({ locale: 'en-GB' }))).toEqual([
      '£20.00',
      '€5.00',
    ]);
  });

  it('adds codes in any case together, once', () => {
    const totals = monthlyTotals([item(5, 'usd'), item(10, 'USD')], 'GBP');
    expect(
      totals.map(({ amount, currency }) => [currency.code, amount]),
    ).toEqual([['USD', 15]]);
  });

  it('has no totals without items', () => {
    expect(monthlyTotals([], 'GBP')).toEqual([]);
  });
});

describe('isIncome', () => {
  it('separates income from payments', () => {
    expect(isIncome({ type: RecurringPaymentType.REGULAR_INCOME })).toBe(true);
    expect(isIncome({ type: RecurringPaymentType.REGULAR_PAYMENT })).toBe(
      false,
    );
  });
});
