import { GualletClientImpl } from './../GualletClient';
import {
  CreateTransactionRequest,
  InboxTransactionQueryResultDto,
  TransactionDto,
  TransactionQueryResultDto,
  UpdateTransactionRequest,
} from './transactions.models';

const TRANSACTIONS_PATH = 'transactions';

/**
 * The API reads range bounds as calendar days in UTC, so send the day the
 * caller meant: the date's own calendar day in the local timezone.
 */
export function toCalendarDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export class TransactionsApi {
  constructor(private readonly client: GualletClientImpl) {}

  async getAll(): Promise<TransactionQueryResultDto> {
    return await this.client.get<TransactionQueryResultDto>({
      path: TRANSACTIONS_PATH,
    });
  }

  async loadTransactions({
    page,
    pageSize,
    accounts,
    categories,
    startDate,
    endDate,
    includeTotals,
  }: {
    page: number;
    pageSize?: number | null;
    accounts?: string[] | null;
    categories?: string[] | null;
    startDate?: Date | null;
    endDate?: Date | null;
    /** Also return meta.totals for every matching transaction. */
    includeTotals?: boolean;
  }): Promise<TransactionQueryResultDto> {
    const params = new URLSearchParams({
      page: page.toString(),
    });

    if (pageSize) {
      params.append('pageSize', pageSize.toString());
    }

    if (accounts?.length) {
      params.append('accounts', accounts.join(','));
    }
    if (categories?.length) {
      params.append('categories', categories.join(','));
    }
    if (startDate) {
      params.append('startDate', toCalendarDay(startDate));
    }
    if (endDate) {
      params.append('endDate', toCalendarDay(endDate));
    }
    if (includeTotals) {
      params.append('includeTotals', 'true');
    }

    const queryPath = `${TRANSACTIONS_PATH}?${params.toString()}`;
    return await this.client.get<TransactionQueryResultDto>({
      path: queryPath,
    });
  }

  async getInbox({
    page,
    pageSize,
  }: {
    page?: number | null;
    pageSize?: number | null;
  } = {}): Promise<InboxTransactionQueryResultDto> {
    const params = new URLSearchParams();

    if (page != null) {
      params.append('page', page.toString());
    }

    if (pageSize != null) {
      params.append('pageSize', pageSize.toString());
    }

    const queryPath =
      params.toString() === ''
        ? `${TRANSACTIONS_PATH}/inbox`
        : `${TRANSACTIONS_PATH}/inbox?${params.toString()}`;

    return await this.client.get<InboxTransactionQueryResultDto>({
      path: queryPath,
    });
  }

  async get(id: string): Promise<TransactionDto> {
    return await this.client.get<TransactionDto>({
      path: `${TRANSACTIONS_PATH}/${id}`,
    });
  }

  async create({
    request,
  }: {
    request: CreateTransactionRequest;
  }): Promise<TransactionDto> {
    return await this.client.post<TransactionDto, CreateTransactionRequest>({
      path: TRANSACTIONS_PATH,
      payload: request,
    });
  }

  async updateTransactionCategory(args: {
    transactionId: string;
    categoryId: string;
  }): Promise<TransactionDto> {
    const queryPath = `transactions/${args.transactionId}`;
    return await this.client.patch<TransactionDto, { categoryId: string }>({
      path: queryPath,
      payload: {
        categoryId: args.categoryId,
      },
    });
  }

  async updateTransactionNotes(args: {
    transactionId: string;
    notes: string;
  }): Promise<TransactionDto> {
    const queryPath = `transactions/${args.transactionId}`;
    return await this.client.patch<TransactionDto, { notes: string }>({
      path: queryPath,
      payload: {
        notes: args.notes,
      },
    });
  }

  async update(args: {
    transactionId: string;
    request: UpdateTransactionRequest;
  }): Promise<TransactionDto> {
    const queryPath = `${TRANSACTIONS_PATH}/${args.transactionId}`;
    return await this.client.patch<TransactionDto, UpdateTransactionRequest>({
      path: queryPath,
      payload: args.request,
    });
  }

  async delete(transactionId: string): Promise<void> {
    await this.client.fetch_delete<void>({
      path: `${TRANSACTIONS_PATH}/${transactionId}`,
    });
  }
}
