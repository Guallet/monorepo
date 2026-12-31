// @vitest-environment jsdom
import { renderScreen } from '@/test/renderScreen';
import { waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { TransactionListScreen } from './TransactionListScreen';

it('asks for the transactions that match all the filters', async () => {
  const loadTransactions = vi.fn().mockResolvedValue({
    transactions: [],
    meta: { total: 0, page: 1, pageSize: 50, hasMore: false },
  });
  const filters = {
    accounts: ['account'],
    categories: ['category'],
    startDate: new Date(2026, 11, 1),
    endDate: new Date(2026, 11, 5),
  };

  await renderScreen(
    <TransactionListScreen
      page={2}
      pageSize={50}
      accounts={filters.accounts}
      categories={filters.categories}
      dateRange={filters}
      onPageChange={vi.fn()}
      onAddTransaction={vi.fn()}
      onEditTransaction={vi.fn()}
      onFiltersUpdated={vi.fn()}
    />,
    {
      accounts: { getAll: vi.fn().mockResolvedValue([]) },
      categories: { getAll: vi.fn().mockResolvedValue([]) },
      transactions: { loadTransactions },
    },
  );

  await waitFor(() =>
    expect(loadTransactions).toHaveBeenCalledWith({
      page: 2,
      pageSize: 50,
      ...filters,
    }),
  );
});
