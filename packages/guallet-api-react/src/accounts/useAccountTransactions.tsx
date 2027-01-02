import { useQuery } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import { toCalendarDay, type TransactionDto } from '@guallet/api-client';

const ACCOUNT_TRANSACTIONS_QUERY_KEY = 'accounts-transactions';

/** Without dates, those of the current month. Both days are included. */
export function useAccountTransactions(
  accountId: string,
  range: { startDate?: Date; endDate?: Date } = {},
) {
  const gualletClient = useGualletClient();

  // The API only gets the days, so a different time is not another request.
  const days = [range.startDate, range.endDate].map(
    (date) => date && toCalendarDay(date),
  );

  const query = useQuery({
    queryKey: [ACCOUNT_TRANSACTIONS_QUERY_KEY, accountId, ...days],
    queryFn: async () => {
      return await gualletClient.accounts.getAccountTransactions(
        accountId,
        range,
      );
    },
  });

  return {
    transactions:
      query.data?.filter((dto): dto is TransactionDto => dto !== undefined) ??
      [],
    ...query,
  };
}
