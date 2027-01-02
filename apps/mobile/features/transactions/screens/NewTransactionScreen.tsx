import { AppScreen } from '@/components/layout/AppScreen';
import { backHeaderOptions } from '@/components/layout/HeaderBackButton';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { TransactionForm } from '../components/TransactionForm';

export function NewTransactionScreen() {
  const router = useRouter();
  const close = useCallback(() => router.back(), [router]);
  return (
    <AppScreen headerOptions={backHeaderOptions} headerTitle="Add transaction">
      <TransactionForm onClose={close} />
    </AppScreen>
  );
}
