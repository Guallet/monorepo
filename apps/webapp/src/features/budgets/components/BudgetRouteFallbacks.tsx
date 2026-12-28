import { LoadError } from '@/components/RouteError/LoadError';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function BudgetNotFound() {
  const { t } = useTranslation();
  return <h1>{t('screens.budgets.details.notFound', 'Budget not found')}</h1>;
}

export function BudgetError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  return (
    <LoadError
      error={error}
      message={t('screens.budgets.details.loadError', 'Error loading budget')}
    />
  );
}
