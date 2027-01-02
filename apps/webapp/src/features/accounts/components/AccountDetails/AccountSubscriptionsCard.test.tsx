// @vitest-environment jsdom
import { renderScreen } from '@/test/renderScreen';
import { screen, waitFor } from '@testing-library/react';
import dayjs from 'dayjs';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { AccountSubscriptionsCard } from './AccountSubscriptionsCard';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, params }: { children: ReactNode; params: object }) => (
    <a href={JSON.stringify(params)}>{children}</a>
  ),
}));

const day = (days: number) => dayjs().add(days, 'day').format('YYYY-MM-DD');
const payment = (id: string, fields: object) => ({
  id,
  name: id,
  amount: 10,
  currency: 'GBP',
  cadence: 'monthly',
  type: 'subscription',
  accountId: 'current',
  ...fields,
});

async function renderCard(accountId: string) {
  const getAll = vi
    .fn()
    .mockResolvedValue([
      payment('Undated', { cadence: 'yearly' }),
      payment('Salary', { startDate: day(5), type: 'regular_income' }),
      payment('Netflix', { startDate: day(2) }),
      payment('Elsewhere', { accountId: 'savings' }),
      payment('Unlinked', { accountId: undefined }),
    ]);
  await renderScreen(<AccountSubscriptionsCard accountId={accountId} />, {
    subscriptions: { getAll },
    user: { getUserSettings: vi.fn().mockResolvedValue({}) },
  });
  await waitFor(() => expect(getAll).toHaveBeenCalled());
}

it('lists what is linked to the account, the next payment first', async () => {
  await renderCard('current');

  await screen.findByText('Netflix');
  const rows = screen.getAllByRole('link').map((row) => row.textContent);
  expect(rows).toHaveLength(3);
  expect(rows[0]).toMatch(/Netflix.*Monthly · next on .*-£10\.00/);
  expect(rows[1]).toMatch(/Salary.*Monthly · next on .*\+£10\.00/);
  expect(rows[2]).toMatch(/Undated.*Yearly-£10\.00/);
});

it('shows nothing for an account without any', async () => {
  await renderCard('loan');

  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByText('Subscriptions and regular payments')).toBeNull();
});
