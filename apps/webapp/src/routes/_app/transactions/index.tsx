import { TransactionListScreen } from '@/features/transactions/screens/TransactionListScreen';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import {
  applyFilters,
  parseDateRange,
  transactionsSearchSchema,
} from '@/features/transactions/models/transactionsSearch';

export const Route = createFileRoute('/_app/transactions/')({
  component: TransactionPage,
  validateSearch: transactionsSearchSchema,
});

function TransactionPage() {
  const navigate = useNavigate({ from: Route.fullPath });

  const { page, pageSize, accounts, categories, dateRange } = Route.useSearch();

  return (
    <TransactionListScreen
      page={page}
      pageSize={pageSize}
      accounts={accounts ?? null}
      categories={categories ?? null}
      dateRange={parseDateRange(dateRange)}
      onAddTransaction={() => {
        navigate({
          to: '/transactions/create',
        });
      }}
      onEditTransaction={(transactionId) => {
        navigate({
          to: '/transactions/$id/edit',
          params: {
            id: transactionId,
          },
        });
      }}
      onFiltersUpdated={(filters) => {
        navigate({ search: (prev) => applyFilters(prev, filters) });
      }}
      onPageChange={(page) => {
        navigate({
          search: (prev) => ({
            ...prev,
            page: page,
          }),
        });
      }}
    />
  );
}
