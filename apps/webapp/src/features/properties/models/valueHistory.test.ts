import type { PropertyDto } from '@guallet/api-client';
import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { valueHistory } from './valueHistory';

const gbp = (amount: number) => ({ amount, currency: 'GBP' });

describe('valueHistory', () => {
  it('joins the purchase, the valuations and the sale in order', () => {
    const history = valueHistory({
      purchaseDate: '2020-01-01',
      purchasePrice: gbp(100),
      saleDate: '2024-01-01',
      salePrice: gbp(150),
      valuations: [
        { date: '2019-06-01', value: gbp(90) },
        { date: '2020-01-01', value: gbp(95) },
        { date: '2022-01-01', value: gbp(120) },
        { date: '2024-01-01', value: gbp(140) },
      ],
    } as PropertyDto);

    expect(history).toEqual(
      [
        ['2019-06-01', 90],
        ['2020-01-01', 95],
        ['2022-01-01', 120],
        ['2024-01-01', 150],
      ].map(([date, value]) => ({ time: dayjs(date).valueOf(), value })),
    );
  });

  it('ends at the current value of the API', () => {
    // The API prefers a valuation to a purchase price of the same day.
    const property = {
      purchaseDate: '2020-01-01',
      purchasePrice: gbp(200000),
      saleDate: null,
      salePrice: null,
      valuations: [
        { date: '2019-06-01', value: gbp(190000) },
        { date: '2020-01-01', value: gbp(210000) },
      ],
      currentValue: gbp(210000),
    } as unknown as PropertyDto;

    expect(valueHistory(property).at(-1)?.value).toBe(
      property.currentValue.amount,
    );
  });

  it('leaves out a price without a date', () => {
    expect(
      valueHistory({
        purchaseDate: null,
        purchasePrice: gbp(100),
        saleDate: null,
        salePrice: null,
        valuations: [],
      } as unknown as PropertyDto),
    ).toEqual([]);
  });
});
