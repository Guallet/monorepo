import { InboxTransactionDto, TransactionDto } from '@guallet/api-client';
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import { primeQueryCache } from '../primeQueryCache';

const TRANSACTIONS_QUERY_KEY = 'transactions';
const TRANSACTIONS_DEFAULT_PAGE_SIZE = 50;

export function useTransactions() {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [TRANSACTIONS_QUERY_KEY],
    queryFn: async () => {
      return await gualletClient.transactions.getAll();
    },
    gcTime: 1000 * 60 * 60, // 1 Hour
    staleTime: 1000 * 60 * 60, // 1 Hour
  });

  return {
    transactions:
      query.data?.transactions
        .filter((dto): dto is TransactionDto => dto !== undefined)
        .map((dto) => ({
          ...dto,
          date: new Date(dto.date),
        })) ?? [],
    metadata: query.data?.meta ?? null,
    ...query,
  };
}

export type TransactionFilters = {
  accounts?: string[] | null;
  categories?: string[] | null;
  startDate?: Date | null;
  endDate?: Date | null;
};

export function useInfiniteTransactions(filters: TransactionFilters = {}) {
  const gualletClient = useGualletClient();

  const queryKey = [
    TRANSACTIONS_QUERY_KEY,
    '-infinite',
    filters.accounts?.join(',') ?? null,
    filters.categories?.join(',') ?? null,
    filters.startDate?.toISOString() ?? null,
    filters.endDate?.toISOString() ?? null,
  ];

  const query = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam }) => {
      return await gualletClient.transactions.loadTransactions({
        page: pageParam,
        pageSize: TRANSACTIONS_DEFAULT_PAGE_SIZE,
        ...filters,
      });
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage === undefined) return undefined;
      const { meta } = lastPage;
      if (meta.hasMore) {
        return meta.page + 1;
      } else {
        // No more pages
        return undefined;
      }
    },
  });

  return {
    transactions:
      query.data?.pages
        .flatMap((x) => x.transactions)
        .filter((dto): dto is TransactionDto => dto !== undefined)
        .map((dto) => ({
          ...dto,
          date: new Date(dto.date),
        })) ?? [],
    metadata: query.data?.pages.at(-1)?.meta ?? null,
    ...query,
  };
}

export function useTransaction(id: string) {
  const gualletClient = useGualletClient();
  const query = useQuery({
    queryKey: [TRANSACTIONS_QUERY_KEY, id],
    queryFn: async () => {
      return await gualletClient.transactions.get(id);
    },
  });

  return {
    transaction: query.data
      ? {
          ...query.data,
          date: new Date(query.data?.date),
        }
      : null,
    ...query,
  };
}

export function useTransactionInbox({
  page = 1,
  pageSize = 50,
}: {
  page?: number;
  pageSize?: number;
} = {}) {
  const gualletClient = useGualletClient();
  const query = useQuery({
    queryKey: [TRANSACTIONS_QUERY_KEY, 'inbox', page, pageSize],
    queryFn: async () => {
      return await gualletClient.transactions.getInbox({ page, pageSize });
    },
  });

  return {
    transactions:
      query.data?.transactions
        ?.filter((dto): dto is InboxTransactionDto => dto !== undefined)
        .map((dto) => ({
          ...dto,
          date: new Date(dto.date),
        })) ?? [],
    metadata: query.data?.meta ?? null,
    ...query,
  };
}

export function useInfiniteTransactionInbox() {
  const gualletClient = useGualletClient();

  const query = useInfiniteQuery({
    queryKey: [TRANSACTIONS_QUERY_KEY, '-inbox-infinite'],
    queryFn: async ({ pageParam }) => {
      return await gualletClient.transactions.getInbox({
        page: pageParam,
        pageSize: TRANSACTIONS_DEFAULT_PAGE_SIZE,
      });
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage === undefined) return undefined;
      const { meta } = lastPage;
      if (meta.hasMore) {
        return meta.page + 1;
      } else {
        // No more pages
        return undefined;
      }
    },
  });

  return {
    transactions:
      query.data?.pages
        .flatMap((x) => x.transactions)
        .filter((dto): dto is InboxTransactionDto => dto !== undefined)
        .map((dto) => ({
          ...dto,
          date: new Date(dto.date),
        })) ?? [],
    // .at(-1) returns the last element of the array. Only compatible with ES2022+
    metadata: query.data?.pages.at(-1)?.meta ?? null,
    ...query,
  };
}

export function useTransactionsWithFilter(filters: {
  page: number;
  pageSize?: number | null;
  accounts?: string[] | null;
  categories?: string[] | null;
  startDate?: Date | null;
  endDate?: Date | null;
}) {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [TRANSACTIONS_QUERY_KEY, 'filter', filters],
    queryFn: async ({ signal }) => {
      const transactions = await gualletClient.transactions.loadTransactions({
        ...filters,
      });

      // Add the individual transactions to the cache
      primeQueryCache(
        queryClient,
        signal,
        transactions.transactions,
        (transaction: TransactionDto) => [
          TRANSACTIONS_QUERY_KEY,
          transaction.id,
        ],
      );

      return transactions;
    },
  });

  return {
    transactions:
      query.data?.transactions
        ?.filter(
          (dto: TransactionDto | undefined): dto is TransactionDto =>
            dto !== undefined,
        )
        .map((dto) => ({
          ...dto,
          date: new Date(dto.date),
        })) ?? [],
    metadata: query.data?.meta ?? null,
    ...query,
  };
}

const ALL_TRANSACTIONS_PAGE_SIZE = 1000;

/**
 * Every transaction that matches the filters, loaded page by page. Use it
 * for totals that must cover the whole range rather than one page.
 */
export function useAllTransactionsWithFilter(filters: TransactionFilters) {
  const gualletClient = useGualletClient();

  const query = useQuery({
    queryKey: [TRANSACTIONS_QUERY_KEY, 'filter-all', filters],
    queryFn: async () => {
      // Keyed by id: a transaction added while pages load shifts the offsets,
      // and the next page then repeats the row at the boundary.
      const transactions = new Map<string, TransactionDto>();
      for (let page = 1; ; page++) {
        const result = await gualletClient.transactions.loadTransactions({
          ...filters,
          page,
          pageSize: ALL_TRANSACTIONS_PAGE_SIZE,
        });
        for (const transaction of result.transactions) {
          transactions.set(transaction.id, transaction);
        }
        if (!result.meta.hasMore || result.transactions.length === 0) {
          return [...transactions.values()];
        }
      }
    },
  });

  return {
    ...query,
    transactions:
      query.data?.map((dto) => ({ ...dto, date: new Date(dto.date) })) ?? [],
  };
}
