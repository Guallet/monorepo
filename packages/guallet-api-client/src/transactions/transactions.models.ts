import type { TransactionSuggestionDto } from '../classification';
export type TransactionDto = {
  id: string;
  accountId: string;
  amount: number;
  currency: string;
  /** ISO 8601 date-time; JSON carries dates as strings. */
  date: string;
  description: string;
  notes: string | null;
  categoryId: string | null;
};

/** Income and spending in one currency, across every matching transaction. */
export type TransactionTotalsDto = {
  currency: string;
  /** Sum of the positive amounts. */
  income: number;
  /** Sum of the negative amounts, as a positive number. */
  spending: number;
};

export type TransactionQueryResultDto = {
  meta: {
    total: number;
    page: number;
    pageSize: number;
    hasMore: boolean;
    /**
     * Totals per currency for every matching transaction, not one page.
     * Present only when the request sets includeTotals.
     */
    totals?: TransactionTotalsDto[];
  };
  transactions: TransactionDto[];
};

export type CreateTransactionRequest = {
  accountId: string;
  description: string;
  notes?: string | null;
  amount: number;
  currency?: string;
  date: Date;
  categoryId?: string | null;
};

export type UpdateTransactionRequest = {
  accountId?: string;
  description?: string | null;
  notes?: string | null;
  amount?: number | null;
  currency?: string | null;
  date?: Date | null;
  categoryId?: string | null;
};

// Inbox transactions are uncategorised, so they carry no `categoryId`.
export type InboxTransactionDto = Omit<TransactionDto, 'categoryId'> & {
  suggestion?: TransactionSuggestionDto;
  processedCategoryId?: string; // Processed category id based by rules
  ruleId?: string; // Rule that processed this transaction
};

export type InboxTransactionQueryResultDto = {
  meta: {
    total: number;
    page: number;
    pageSize: number;
    hasMore: boolean;
  };
  transactions: InboxTransactionDto[];
};
