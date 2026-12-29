import type { InboxTransactionDto, TransactionDto } from '@guallet/api-client';

/**
 * A transaction as the transaction hooks return it: the API sends `date` as an
 * ISO 8601 string, and the hooks parse it into a `Date`.
 */
export type Transaction = Omit<TransactionDto, 'date'> & { date: Date };

/** An inbox transaction with `date` parsed, as the hooks return it. */
export type InboxTransaction = Omit<InboxTransactionDto, 'date'> & {
  date: Date;
};
