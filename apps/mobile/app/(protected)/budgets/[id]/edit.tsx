import { useLocalSearchParams } from 'expo-router';
import { useBudget } from '@guallet/api-react';
import BudgetFormScreen from '@/features/budgets/screens/BudgetFormScreen';

export default function EditBudgetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { budget, isError, isLoading, fetchStatus, refetch } = useBudget(id);

  return (
    <BudgetFormScreen
      key={id}
      budget={budget}
      isError={isError}
      isLoading={isLoading}
      isOffline={!budget && fetchStatus === 'paused'}
      onRetry={() => void refetch()}
    />
  );
}
