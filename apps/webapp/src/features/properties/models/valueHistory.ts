import type { PropertyDto } from '@guallet/api-client';
import dayjs from 'dayjs';

export interface ValuePoint {
  /** Local midnight in milliseconds, so the chart can space days in time. */
  time: number;
  value: number;
}

/**
 * The known values of a property over time, oldest first: the purchase, the
 * valuations and the sale. On one day, a valuation wins over the purchase
 * price, as in the API's current value, and the sale price wins over both.
 */
export function valueHistory(property: PropertyDto): ValuePoint[] {
  const values = new Map<string, number>();
  if (property.purchaseDate && property.purchasePrice) {
    values.set(property.purchaseDate, property.purchasePrice.amount);
  }
  for (const { date, value } of property.valuations) {
    values.set(date, value.amount);
  }
  if (property.saleDate && property.salePrice) {
    values.set(property.saleDate, property.salePrice.amount);
  }
  return [...values]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ time: dayjs(date).valueOf(), value }));
}
