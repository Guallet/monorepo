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
  if (!start.isBefore(today)) return start.toDate();
  // Start at the last complete interval, always anchored to the original
  // day so short months and leap years don't shift later payments.
  const count = Math.floor(today.diff(start, unit) / step);
  const next = start.add(count * step, unit);
  return (
    next.isBefore(today) ? start.add((count + 1) * step, unit) : next
  ).toDate();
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
