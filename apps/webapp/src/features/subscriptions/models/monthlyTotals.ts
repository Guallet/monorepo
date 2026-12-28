import {
  RecurrenceCadence,
  RecurringPaymentType,
  type SubscriptionDto,
} from '@guallet/api-client';
import { Money } from '@guallet/money';
import { isSameCurrency, sortCurrencies, sumMoney } from '@/utils/sumMoney';

const PAYMENTS_PER_YEAR: Record<RecurrenceCadence, number> = {
  [RecurrenceCadence.WEEKLY]: 52,
  [RecurrenceCadence.BIWEEKLY]: 26,
  [RecurrenceCadence.MONTHLY]: 12,
  [RecurrenceCadence.QUARTERLY]: 4,
  [RecurrenceCadence.YEARLY]: 1,
};

type RecurringItem = Pick<
  SubscriptionDto,
  'amount' | 'cadence' | 'currency' | 'type'
>;

export function isIncome(item: Pick<SubscriptionDto, 'type'>): boolean {
  return item.type === RecurringPaymentType.REGULAR_INCOME;
}

/** What an item comes to in an average month. */
export function monthlyAmount(item: RecurringItem): Money {
  return Money.fromCurrencyCode({
    amount: Number(item.amount),
    currencyCode: item.currency,
  })
    .abs()
    .multiply(PAYMENTS_PER_YEAR[item.cadence])
    .divide(12);
}

/** Average monthly totals, one for each currency. */
export function monthlyTotals(
  items: readonly RecurringItem[],
  preferredCurrency: string,
): Money[] {
  return sortCurrencies(
    items.map((item) => item.currency),
    preferredCurrency,
  ).map((currency) =>
    sumMoney(
      items
        .filter((item) => isSameCurrency(item.currency, currency))
        .map((item) => monthlyAmount(item).amount),
      currency,
    ),
  );
}
