import type { Property } from './entities/property.entity';
import { getPropertyFigures } from './property-figures';

/** Rows as PostgreSQL sends them: decimals are strings. */
const property = (values: object = {}) =>
  ({
    id: 'property-1',
    purchase_date: '2020-01-31',
    purchase_price_amount: '200000',
    purchase_price_currency: 'GBP',
    purchase_costs_amount: '1000.10',
    purchase_costs_currency: 'GBP',
    sale_date: null,
    sale_price_amount: null,
    sale_price_currency: null,
    valuations: [],
    mortgages: [],
    ...values,
  }) as unknown as Property;
const gbp = (amount: number) => ({ amount, currency: 'GBP' });

describe('getPropertyFigures', () => {
  it('uses the purchase price without a valuation', () => {
    expect(getPropertyFigures(property())).toEqual({
      isSold: false,
      currentValue: gbp(200000),
      valuedOn: '2020-01-31',
      mortgageDebt: gbp(0),
      equity: gbp(200000),
      gain: gbp(-1000.1),
    });
  });

  it('uses the latest valuation, whatever their order', () => {
    const figures = getPropertyFigures(
      property({
        valuations: [
          { date: '2024-01-01', amount: '240000', currency: 'GBP' },
          { date: '2026-01-01', amount: '250000.30', currency: 'GBP' },
          { date: '2025-01-01', amount: '260000', currency: 'GBP' },
        ],
      }),
    );

    expect(figures).toMatchObject({
      currentValue: gbp(250000.3),
      valuedOn: '2026-01-01',
      gain: gbp(49000.2),
    });
  });

  it('uses the purchase price when it is newer than every valuation', () => {
    const valuations = [
      { date: '2019-01-01', amount: '150000', currency: 'GBP' },
    ];
    expect(getPropertyFigures(property({ valuations }))).toMatchObject({
      currentValue: gbp(200000),
      valuedOn: '2020-01-31',
      equity: gbp(200000),
    });
    // Without its day, nobody knows which one is newer.
    expect(
      getPropertyFigures(property({ valuations, purchase_date: null })),
    ).toMatchObject({ currentValue: gbp(150000), valuedOn: '2019-01-01' });
  });

  it('prefers a valuation of the day of the purchase', () => {
    const figures = getPropertyFigures(
      property({
        valuations: [{ date: '2020-01-31', amount: '210000', currency: 'GBP' }],
      }),
    );
    expect(figures.currentValue).toEqual(gbp(210000));
  });

  it('subtracts every mortgage', () => {
    const figures = getPropertyFigures(
      property({
        mortgages: [
          { balance: '-100000.10', currency: 'GBP' },
          { balance: '-20000.20', currency: 'GBP' },
        ],
      }),
    );

    expect(figures).toMatchObject({
      mortgageDebt: gbp(120000.3),
      equity: gbp(79999.7),
    });
  });

  it('has no debt or equity when a mortgage is in another currency', () => {
    const figures = getPropertyFigures(
      property({
        mortgages: [
          { balance: '-100000', currency: 'GBP' },
          { balance: '-5000', currency: 'EUR' },
        ],
      }),
    );

    expect(figures).toMatchObject({
      currentValue: gbp(200000),
      mortgageDebt: null,
      equity: null,
    });
  });

  it('works out the gain from the sale price, and no equity, once sold', () => {
    const figures = getPropertyFigures(
      property({
        sale_date: '2026-02-01',
        sale_price_amount: '300000',
        sale_price_currency: 'GBP',
        valuations: [{ date: '2025-01-01', amount: '260000', currency: 'GBP' }],
      }),
    );

    expect(figures).toMatchObject({
      isSold: true,
      equity: null,
      gain: gbp(98999.9),
    });
  });

  it('has no gain without a purchase price', () => {
    const figures = getPropertyFigures(
      property({
        purchase_date: null,
        purchase_price_amount: null,
        purchase_price_currency: null,
        purchase_costs_amount: null,
        purchase_costs_currency: null,
        valuations: [{ date: '2025-01-01', amount: '260000', currency: 'GBP' }],
      }),
    );

    expect(figures.gain).toBeNull();
  });
});
