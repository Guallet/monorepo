import { AppScreen } from '@/components/layout/AppScreen';
import { backHeaderOptions } from '@/components/layout/HeaderBackButton';
import { useTransaction } from '@guallet/api-react';
import { ApiError } from '@guallet/api-client';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { TransactionForm } from '../components/TransactionForm';
import { TransactionState } from '../components/TransactionState';

export function TransactionDetailsScreen({
  transactionId,
}: Readonly<{ transactionId: string }>) {
  const router = useRouter();
  const { transaction, isLoading, error, refetch } =
    useTransaction(transactionId);
  const close = useCallback(() => router.back(), [router]);

  if (transaction) {
    return (
      <AppScreen
        headerOptions={backHeaderOptions}
        headerTitle="Edit transaction"
      >
        <TransactionForm
          key={transaction.id}
          transaction={transaction}
          onClose={close}
        />
      </AppScreen>
    );
  }
  if (isLoading) {
    return (
      <AppScreen
        headerOptions={backHeaderOptions}
        headerTitle="Edit transaction"
      >
        <TransactionState title="Loading transaction…" isLoading />
      </AppScreen>
    );
  }
  if (error instanceof ApiError && error.status === 404) {
    return (
      <AppScreen
        headerOptions={backHeaderOptions}
        headerTitle="Edit transaction"
      >
        <TransactionState
          title="Transaction not found"
          body="It may have been deleted."
          action="Go back"
          onAction={close}
        />
      </AppScreen>
    );
  }
  return (
    <AppScreen headerOptions={backHeaderOptions} headerTitle="Edit transaction">
      <TransactionState
        title="We couldn’t load this transaction"
        body="Check your connection and try again."
        action="Try again"
        onAction={() => void refetch()}
      />
    </AppScreen>
  );
}
