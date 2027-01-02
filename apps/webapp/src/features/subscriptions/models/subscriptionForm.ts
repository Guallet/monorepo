import dayjs from 'dayjs';
import { RecurrenceCadence, RecurringPaymentType } from '@guallet/api-client';
import type { TFunction } from 'i18next';
import { z } from 'zod';

/**
 * Values of the new and edit subscription forms. Date inputs give
 * `YYYY-MM-DD` strings, so the start date is coerced to a `Date`.
 */
export const createSubscriptionFormSchema = (t: TFunction) =>
  z.object({
    name: z.string().min(1, {
      message: t(
        'screens.subscriptions.form.validation.name',
        'Name is required',
      ),
    }),
    amount: z.number().min(0, {
      message: t(
        'screens.subscriptions.form.validation.amount',
        'Amount must be positive',
      ),
    }),
    currency: z.string().nullable(),
    cadence: z.enum(RecurrenceCadence),
    type: z.enum(RecurringPaymentType),
    startDate: z.coerce.date().nullable(),
    imageUrl: z.string().optional(),
    accountId: z.string().nullable(),
  });

export type SubscriptionFormValues = z.infer<
  ReturnType<typeof createSubscriptionFormSchema>
>;

/**
 * `YYYY-MM-DD` in local time, as the subscriptions API expects. Accepts the
 * strings Mantine date inputs give as well as dates.
 */
export function toApiDate(date: Date | string): string {
  return dayjs(date).format('YYYY-MM-DD');
}

/**
 * The start date of a saved subscription, as midnight local time. The API sends
 * `YYYY-MM-DD`, or midnight UTC with the time just after a save. Read as is,
 * both can be the day before, west of UTC.
 */
export function fromApiDate(date: string): Date {
  return dayjs(date.slice(0, 10)).toDate();
}
