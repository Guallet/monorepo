import { balanceAdjustment } from './balance-adjustment';

describe('balanceAdjustment', () => {
  const adjust = (previous: number | string, next: number, currency = 'GBP') =>
    balanceAdjustment(
      { balance: previous, currency },
      { balance: next, currency },
    );

  it.each([
    [100, 150, 50],
    [150, 100, -50],
    [-200, -50, 150],
    ['100.10', 100.3, 0.2],
    [0.3, 0.1, -0.2],
    [100, 100, 0],
    [100.30000000000001, 100.3, 0],
    ['100000000.10', 100000000.2, 0.1],
    ['100000000.10000000', 100000000.2, 0.1],
    ['-0.50', 0.25, 0.75],
    [99999999.99, 100000000.1, 0.11],
  ])('from %s to %s is %s', (previous, next, expected) => {
    expect(adjust(previous, next)).toBe(expected);
  });

  it.each([
    ['HUF', 100, 100.5, 0.5],
    ['JPY', 1000, 1250, 250],
    ['KWD', 1.001, 1.004, 0.003],
    ['BTC', 0.001, 0.0015, 0.0005],
    // JavaScript writes these as 1e-8 and 1.5e-7.
    ['BTC', '0', 0.00000001, 0.00000001],
    ['BTC', 0.00000015, 0.00000005, -0.0000001],
  ])('keeps the precision of %s', (currency, previous, next, expected) => {
    expect(adjust(previous, next, currency)).toBe(expected);
  });

  it('is 0 when the currency changes', () => {
    expect(
      balanceAdjustment(
        { balance: 50, currency: 'GBP' },
        { balance: 60, currency: 'EUR' },
      ),
    ).toBe(0);
  });

  it('ignores the case of the currency code', () => {
    expect(
      balanceAdjustment(
        { balance: 50, currency: 'GBP' },
        { balance: 60, currency: 'gbp' },
      ),
    ).toBe(10);
  });
});
