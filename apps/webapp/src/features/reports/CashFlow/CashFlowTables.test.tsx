// @vitest-environment jsdom
import type { CategoryDataRowDto } from '@guallet/api-client';
import { screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderScreen } from '@/test/renderScreen';
import { CashFlowTables } from './CashFlowTables';

const year = (january: string, zero: string) => [
  january,
  ...Array<string>(11).fill(zero),
];
const row = (
  currency: string,
  categoryName: string,
  values: string[],
  changes: Partial<CategoryDataRowDto> = {},
): CategoryDataRowDto => ({
  currency,
  categoryId: categoryName,
  categoryName,
  isParent: true,
  totalTransactions: 1,
  values,
  subcategories: [],
  ...changes,
});
const render = (rows: CategoryDataRowDto[]) =>
  renderScreen(<CashFlowTables rows={rows} />, {
    user: {
      getUserSettings: vi
        .fn()
        .mockResolvedValue({ currencies: { default_currency: 'JPY' } }),
    },
  });
/** The January amount of a row. */
const january = (table: HTMLElement, name: string) =>
  within(
    within(table).getByRole('row', { name: new RegExp(name) }),
  ).getAllByRole('cell')[1].textContent;

it('shows and adds up each currency on its own', async () => {
  await render([
    row('GBP', 'Food', year('0.10', '0.00')),
    row('GBP', 'Rent', year('0.20', '0.00')),
    row('JPY', 'Food', year('100', '0')),
    row('JPY', 'Rent', year('0', '0'), { totalTransactions: 0 }),
    row('KWD', 'Food', year('1.005', '0.000')),
    row('ZZZ', 'Food', year('5.00', '0.00')),
  ]);
  await screen.findAllByRole('table');

  // The user's default currency goes first.
  await vi.waitFor(() =>
    expect(
      screen.getAllByRole('heading').map((heading) => heading.textContent),
    ).toEqual(['JPY', 'GBP', 'KWD', 'ZZZ']),
  );
  const [jpy, gbp, kwd, unknown] = screen.getAllByRole('table');
  expect(january(jpy, 'Total')).toBe('¥100');
  expect(january(gbp, 'Total')).toBe('£0.30');
  expect(january(kwd, 'Total')).toMatch(/^KWD\s1\.005$/);
  expect(january(unknown, 'Total')).toBe('5 ZZZ');
  expect(within(jpy).queryByText('Rent')).toBeNull();
});

it('keeps every digit, also with a currency the app does not know', async () => {
  const rows = (currency: string) => [
    row(currency, 'Food', year('9007199254740993.01', '0.00')),
    row(currency, 'Rent', year('-0.50', '-0.05')),
  ];
  await render([...rows('ZZZ'), ...rows('GBP')]);
  const [gbp, unknown] = await screen.findAllByRole('table');

  expect(january(unknown, 'Food')).toBe('9007199254740993.01 ZZZ');
  expect(january(unknown, 'Rent')).toBe('-0.5 ZZZ');
  expect(january(unknown, 'Total')).toBe('9007199254740992.51 ZZZ');
  expect(within(unknown).getAllByText('-0.05 ZZZ')).toHaveLength(22);
  expect(january(gbp, 'Total')).toBe('£9,007,199,254,740,992.51');
});

it('shows one currency without a heading, with its empty categories', async () => {
  const { user } = await render([
    row('EUR', 'Food', year('-12.50', '0.00'), {
      subcategories: [
        {
          categoryId: 'shop',
          categoryName: 'Groceries',
          totalTransactions: 1,
          values: year('-2.50', '0.00'),
        },
      ],
    }),
    row('EUR', 'Rent', year('0.00', '0.00'), { totalTransactions: 0 }),
  ]);
  const table = screen.getByRole('table');

  expect(screen.queryByRole('heading')).toBeNull();
  expect(january(table, 'Food')).toBe('-€12.50');
  expect(january(table, 'Rent')).toBe('€0.00');
  await user.click(screen.getByText('Food'));
  expect(january(table, 'Groceries')).toBe('-€2.50');
});

it('says when there is nothing to show', async () => {
  await render([]);

  expect(
    screen.getByText('No transactions match these filters.'),
  ).toBeDefined();
});
