import { persistBankTransactions } from './persist-bank-transactions';
import { parseProviderTransactionDate } from './provider-transaction-date';
import { Repository } from 'typeorm';
import { Transaction } from './entities/transaction.entity';
import {
  TransactionDataProvider,
  TransactionMetadata,
} from './entities/transaction-metadata.model';

export type PersonalProviderTransaction = {
  id: string | number;
  amount: number | string;
  currency?: string | null;
  date: string;
  merchant?: string | null;
  description?: string | null;
  name?: string | null;
};

export async function persistPersonalProviderTransactions({
  repository,
  accountId,
  provider,
  userId,
  remoteAccountId,
  currency,
  transactions,
}: {
  repository: Repository<Transaction>;
  accountId: string;
  provider: Extract<
    TransactionDataProvider,
    'lunchflow' | 'synci' | 'banksync'
  >;
  userId: string;
  remoteAccountId: string;
  currency: string;
  transactions: PersonalProviderTransaction[];
}): Promise<number> {
  const externalId = (id: string | number) =>
    `${provider}:${userId}:${remoteAccountId}:${id}`;
  const rows = transactions.map((transaction) => {
    const date = parseProviderTransactionDate(transaction.date);
    if (!date) {
      throw new Error(
        `Invalid ${provider} transaction date for transaction ${transaction.id}`,
      );
    }
    return {
      accountId,
      externalId: externalId(transaction.id),
      amount: Number(transaction.amount),
      currency: transaction.currency || currency,
      date,
      description:
        transaction.merchant ||
        transaction.description ||
        transaction.name ||
        '',
      metadata: {
        provider,
        data: transaction as TransactionMetadata['data'],
      },
    };
  });
  return await persistBankTransactions(repository, accountId, rows);
}
