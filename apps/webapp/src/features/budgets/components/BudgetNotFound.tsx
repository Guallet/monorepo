import { useTranslation } from 'react-i18next';

export function BudgetNotFound() {
  const { t } = useTranslation();
  return <h1>{t('screens.budgets.details.notFound', 'Budget not found')}</h1>;
}
