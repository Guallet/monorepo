import type { PropertyDto } from '@guallet/api-client';
import dayjs from 'dayjs';

export interface ValuePoint {
  /** Local midnight in milliseconds, so the chart can space days in time. */
  time: number;
  value: number;
}

/**
 * The known values of a property over time, oldest first: the purchase, the
 * valuations and the sale. On one day, the purchase and sale prices win over a
 * valuation: they are what was paid.
 */
export function valueHistory(property: PropertyDto): ValuePoint[] {
  const values = new Map(
    property.valuations.map(({ date, value }) => [date, value.amount]),
  );
  if (property.purchaseDate && property.purchasePrice) {
    values.set(property.purchaseDate, property.purchasePrice.amount);
  }
  if (property.saleDate && property.salePrice) {
    values.set(property.saleDate, property.salePrice.amount);
  }
  return [...values]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ time: dayjs(date).valueOf(), value }));
}
