import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { useAccounts, useSavingGoals } from '@guallet/api-react';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { SavingGoalProgressItem } from './SavingGoalProgressItem';
import { DashboardWidget } from './WidgetUi';

const MAX_GOALS = 3;

export function SavingGoalsWidget() {
  const router = useRouter();
  const query = useSavingGoals();
  const { accounts } = useAccounts();
  const { defaultCurrency } = useMobileUserPreferences();

  return (
    <DashboardWidget
      emptyMessage="No saving goals yet. Create your first goal to track progress."
      isEmpty={query.savingGoals.length === 0}
      onViewAll={() => router.push('/saving-goals')}
      queries={[query]}
      title="Saving goals"
    >
      {query.savingGoals.slice(0, MAX_GOALS).map((goal) => (
        <Pressable
          key={goal.id}
          accessibilityRole="button"
          accessibilityLabel={`View ${goal.name} goal`}
          onPress={() => router.push(`/saving-goals/${goal.id}`)}
        >
          <SavingGoalProgressItem
            goal={goal}
            currency={
              accounts.find((account) => goal.accounts.includes(account.id))
                ?.currency ?? defaultCurrency
            }
          />
        </Pressable>
      ))}
    </DashboardWidget>
  );
}
