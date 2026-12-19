import { SavingGoalForm } from '@/features/savingGoals/components/SavingGoalForm';
import { createFileRoute, useNavigate } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/saving-goals/new')({
  component: NewSavingGoalPage,
});

function NewSavingGoalPage() {
  const navigate = useNavigate();
  const goToGoals = () => navigate({ to: '/saving-goals' });

  return <SavingGoalForm onSuccess={goToGoals} onCancel={goToGoals} />;
}
