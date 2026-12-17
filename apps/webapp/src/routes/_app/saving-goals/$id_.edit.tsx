import { BaseScreen } from '@/components/Screens/BaseScreen';
import { SavingGoalForm } from '@/features/savingGoals/components/SavingGoalForm';
import { useSavingGoal } from '@guallet/api-react';
import { Alert } from '@mantine/core';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export const Route = createFileRoute('/_app/saving-goals/$id_/edit')({
  component: EditSavingGoalPage,
});

function EditSavingGoalPage() {
  const { t } = useTranslation();
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { savingGoal, isLoading, error } = useSavingGoal(id);
  const goToGoals = () => navigate({ to: '/saving-goals' });

  if (error) {
    return (
      <BaseScreen
        title={t('screens.savingGoals.edit.title', 'Edit saving goal')}
      >
        <Alert
          color="red"
          title={t('screens.savingGoals.edit.error.title', 'Error')}
        >
          {t(
            'screens.savingGoals.edit.error.message',
            'Failed to load saving goal',
          )}
        </Alert>
      </BaseScreen>
    );
  }

  if (isLoading || !savingGoal) {
    return <BaseScreen isLoading>{null}</BaseScreen>;
  }

  return (
    <SavingGoalForm
      key={savingGoal.id}
      savingGoal={savingGoal}
      onSuccess={goToGoals}
      onCancel={goToGoals}
    />
  );
}
