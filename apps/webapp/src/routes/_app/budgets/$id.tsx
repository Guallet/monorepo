import { BudgetNotFound } from '@/features/budgets/components/BudgetNotFound';
import { BudgetError } from '@/features/budgets/components/BudgetError';
import { BudgetDetailsScreen } from '@/features/budgets/screens/BudgetDetailsScreen';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/budgets/$id')({
  component: BudgetDetailsPage,
  notFoundComponent: BudgetNotFound,
  errorComponent: BudgetError,
});

function BudgetDetailsPage() {
  const { id } = Route.useParams();
  return <BudgetDetailsScreen budgetId={id} />;
}
