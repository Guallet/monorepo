import type { MoneyFlowRowDto } from '@guallet/api-client';
import { Currency, Money } from '@guallet/money';
import { describe, expect, it } from 'vitest';
import {
  getMoneyFlowAmounts,
  getMoneyFlowChartData,
  getMoneyFlowDecimal,
  toDecimalString,
} from './moneyFlow';

const currency = Currency.fromISOCode('GBP');
const money = (amount: string, code: string) => ({
  amount: Number(amount),
  currency: code,
});
const food = { id: 'food', name: 'Food' };
const groceries = { id: 'groceries', name: 'Groceries' };
const labels = {
  total: 'Cash flow',
  surplus: 'Left over',
  shortfall: 'Shortfall',
};

describe('toDecimalString', () => {
  it.each([
    [0, '0'],
    [100, '100'],
    [0.1, '0.1'],
    [1234.56, '1234.56'],
    [1e-7, '0.0000001'],
    [2.5e-10, '0.00000000025'],
    [1e21, '1000000000000000000000'],
  ])('writes %s as %s', (amount, decimal) => {
    expect(toDecimalString(amount)).toBe(decimal);
  });
});

describe('money flow amounts', () => {
  it('keeps each direction, direct parent amounts, and uncategorised activity at both levels', () => {
    const rows: MoneyFlowRowDto[] = [
      {
        currency: 'GBP',
        category: food,
        subcategory: groceries,
        moneyIn: money('0.10', 'GBP'),
        moneyOut: money('0.20', 'GBP'),
      },
      {
        currency: 'GBP',
        category: food,
        subcategory: null,
        moneyIn: money('0.20', 'GBP'),
        moneyOut: money('0', 'GBP'),
      },
      {
        currency: 'GBP',
        category: null,
        subcategory: null,
        moneyIn: money('0', 'GBP'),
        moneyOut: money('0.10', 'GBP'),
      },
      {
        currency: 'EUR',
        category: food,
        subcategory: groceries,
        moneyIn: money('100', 'EUR'),
        moneyOut: money('200', 'EUR'),
      },
    ];

    const overview = getMoneyFlowAmounts(rows, currency, '1', 'Uncategorised');
    expect(overview).toMatchObject({ moneyIn: 30n, moneyOut: 30n, net: 0n });
    expect(overview.categories).toMatchObject([
      { id: 'food', fullName: 'Food', moneyIn: 30n, moneyOut: 20n },
      { id: null, fullName: 'Uncategorised', moneyIn: 0n, moneyOut: 10n },
    ]);

    const details = getMoneyFlowAmounts(rows, currency, '2', 'Uncategorised');
    expect(details).toMatchObject({ moneyIn: 30n, moneyOut: 30n, net: 0n });
    expect(details.categories).toMatchObject([
      {
        id: 'groceries',
        fullName: 'Food / Groceries',
        moneyIn: 10n,
        moneyOut: 20n,
      },
      { id: 'food', fullName: 'Food', moneyIn: 20n, moneyOut: 0n },
      { id: null, fullName: 'Uncategorised', moneyIn: 0n, moneyOut: 10n },
    ]);
  });

  it('labels subcategories that share a name with their full path', () => {
    const transport = { id: 'transport', name: 'Transport' };
    const rows: MoneyFlowRowDto[] = [
      {
        currency: 'GBP',
        category: food,
        subcategory: { id: 'food-other', name: 'Other' },
        moneyIn: money('0', 'GBP'),
        moneyOut: money('1', 'GBP'),
      },
      {
        currency: 'GBP',
        category: transport,
        subcategory: { id: 'transport-other', name: 'Other' },
        moneyIn: money('0', 'GBP'),
        moneyOut: money('2', 'GBP'),
      },
      {
        currency: 'GBP',
        category: food,
        subcategory: groceries,
        moneyIn: money('0', 'GBP'),
        moneyOut: money('3', 'GBP'),
      },
    ];

    const { categories } = getMoneyFlowAmounts(
      rows,
      currency,
      '2',
      'Uncategorised',
    );
    expect(categories.map(({ name }) => name)).toEqual([
      'Food / Other',
      'Transport / Other',
      'Groceries',
    ]);
  });

  it.each(['0.004', '0.005'])(
    'preserves two £%s entries through aggregation and rounds only the display',
    (value) => {
      const rows: MoneyFlowRowDto[] = [
        {
          currency: 'GBP',
          category: food,
          subcategory: groceries,
          moneyIn: money(value, 'GBP'),
          moneyOut: money('0', 'GBP'),
        },
        {
          currency: 'GBP',
          category: food,
          subcategory: null,
          moneyIn: money(value, 'GBP'),
          moneyOut: money('0', 'GBP'),
        },
      ];
      const overview = getMoneyFlowAmounts(
        rows,
        currency,
        '1',
        'Uncategorised',
      );
      const details = getMoneyFlowAmounts(rows, currency, '2', 'Uncategorised');
      expect(overview.categories).toHaveLength(1);
      expect(details.categories).toHaveLength(2);
      expect(details.net).toBe(overview.net);
      const amount = getMoneyFlowDecimal(
        details.moneyIn,
        details.decimalPlaces,
      );
      expect(Money.formatDecimal(amount, currency, 'en-GB')).toBe('£0.01');

      const { links, nodes } = getMoneyFlowChartData(details, labels);
      const centre = nodes.findIndex((node) => node.kind === 'total');
      expect(
        links
          .filter((link) => link.target === centre)
          .map((link) => link.value),
      ).toEqual([Number(value), Number(value)]);
    },
  );

  it.each([
    ['500', '150', 'surplus', 500, 350],
    ['150', '500', 'shortfall', 500, -350],
    ['500', '0', 'surplus', 500, 500],
    ['0', '500', 'shortfall', 500, -500],
    ['500', '500', 'total', 500, 500],
  ])(
    'balances links for %s in and %s out in a zero-decimal currency',
    (moneyIn, moneyOut, kind, total, difference) => {
      const amounts = getMoneyFlowAmounts(
        [
          {
            currency: 'JPY',
            category: food,
            subcategory: null,
            moneyIn: money(moneyIn, 'JPY'),
            moneyOut: money(moneyOut, 'JPY'),
          },
        ],
        Currency.fromISOCode('JPY'),
        '1',
        'Uncategorised',
      );
      const { nodes, links } = getMoneyFlowChartData(amounts, labels);
      const centre = nodes.findIndex((node) => node.kind === 'total');
      const incoming = links.filter((link) => link.target === centre);
      const outgoing = links.filter((link) => link.source === centre);

      expect(incoming.reduce((sum, link) => sum + link.value, 0)).toBe(total);
      expect(outgoing.reduce((sum, link) => sum + link.value, 0)).toBe(total);
      expect(nodes.find((node) => node.kind === kind)?.amount).toBe(
        BigInt(difference),
      );
      expect(links.every((link) => link.value > 0)).toBe(true);
    },
  );
});
