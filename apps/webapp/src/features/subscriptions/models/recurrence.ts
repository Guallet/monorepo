import { RecurrenceCadence } from '@guallet/api-client';
import dayjs from 'dayjs';
import type { TFunction } from 'i18next';
import { fromApiDate } from './subscriptionForm';

const STEPS: Record<RecurrenceCadence, [number, 'week' | 'month' | 'year']> = {
  [RecurrenceCadence.WEEKLY]: [1, 'week'],
  [RecurrenceCadence.BIWEEKLY]: [2, 'week'],
  [RecurrenceCadence.MONTHLY]: [1, 'month'],
  [RecurrenceCadence.QUARTERLY]: [3, 'month'],
  [RecurrenceCadence.YEARLY]: [1, 'year'],
};

/** The first payment that is not in the past: today counts as next. */
export function nextPaymentDateFrom(
  startDate: string,
  cadence: RecurrenceCadence,
): Date {
  const start = dayjs(fromApiDate(startDate));
  const today = dayjs().startOf('day');
  const [step, unit] = STEPS[cadence];
  let next = start;
  // Counted from the start, so a payment on the 31st returns to the 31st after
  // a shorter month.
  for (let count = 1; next.isBefore(today); count += 1) {
    next = start.add(count * step, unit);
  }
  return next.toDate();
}

export function getCadenceLabel(
  t: TFunction,
  cadence: RecurrenceCadence,
): string {
  switch (cadence) {
    case RecurrenceCadence.WEEKLY:
      return t('screens.subscriptions.list.cadence.weekly', 'Weekly');
    case RecurrenceCadence.BIWEEKLY:
      return t('screens.subscriptions.list.cadence.biweekly', 'Bi-weekly');
    case RecurrenceCadence.MONTHLY:
      return t('screens.subscriptions.list.cadence.monthly', 'Monthly');
    case RecurrenceCadence.QUARTERLY:
      return t('screens.subscriptions.list.cadence.quarterly', 'Quarterly');
    case RecurrenceCadence.YEARLY:
      return t('screens.subscriptions.list.cadence.yearly', 'Yearly');
    default:
      return t('screens.subscriptions.list.cadence.unknown', 'Unknown');
  }
}
