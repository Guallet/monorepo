import dayjs from 'dayjs';
import { RecurrenceCadence, RecurringPaymentType } from '@guallet/api-client';
import { z } from 'zod';

/**
 * Values of the new and edit subscription forms. Date inputs give
 * `YYYY-MM-DD` strings, so the start date is coerced to a `Date`.
 */
export const subscriptionFormSchema = z.object({
  name: z.string().min(1, { message: 'Name is required' }),
  amount: z.number().min(0, { message: 'Amount must be positive' }),
  currency: z.string().nullable(),
  cadence: z.enum(RecurrenceCadence),
  type: z.enum(RecurringPaymentType),
  startDate: z.coerce.date().nullable(),
  imageUrl: z.string().optional(),
});

export type SubscriptionFormValues = z.infer<typeof subscriptionFormSchema>;

/**
 * `YYYY-MM-DD` in local time, as the subscriptions API expects. Accepts the
 * strings Mantine date inputs give as well as dates.
 */
export function toApiDate(date: Date | string): string {
  return dayjs(date).format('YYYY-MM-DD');
}
