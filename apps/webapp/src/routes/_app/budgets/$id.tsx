import { BudgetDetailsScreen } from '@/features/budgets/screens/BudgetDetailsScreen';
import { Text } from '@mantine/core';
import {
  createFileRoute,
  type ErrorComponentProps,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export const Route = createFileRoute('/_app/budgets/$id')({
  component: BudgetDetailsPage,
  notFoundComponent: BudgetNotFound,
  errorComponent: BudgetError,
});

function BudgetDetailsPage() {
  const { id } = Route.useParams();
  return <BudgetDetailsScreen budgetId={id} />;
}

function BudgetNotFound() {
  const { t } = useTranslation();
  return <h1>{t('screens.budgets.details.notFound', 'Budget not found')}</h1>;
}

function BudgetError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  useEffect(() => {
    console.error('Error loading budget', error);
  }, [error]);
  return (
    <Text>
      {t('screens.budgets.details.loadError', 'Error loading budget')}
    </Text>
  );
}
