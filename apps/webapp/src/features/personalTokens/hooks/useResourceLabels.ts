import { useTranslation } from 'react-i18next';
import type { PersonalTokenResource } from '../models/personalTokenScopes';

/** Names of the resources a token can be granted, for the form and the list. */
export function useResourceLabels(): Record<PersonalTokenResource, string> {
  const { t } = useTranslation();
  return {
    accounts: t(
      'screens.settings.personalTokens.form.resources.accounts',
      'Accounts',
    ),
    institutions: t(
      'screens.settings.personalTokens.form.resources.institutions',
      'Institutions',
    ),
    transactions: t(
      'screens.settings.personalTokens.form.resources.transactions',
      'Transactions',
    ),
    categories: t(
      'screens.settings.personalTokens.form.resources.categories',
      'Categories',
    ),
    budgets: t(
      'screens.settings.personalTokens.form.resources.budgets',
      'Budgets',
    ),
    properties: t(
      'screens.settings.personalTokens.form.resources.properties',
      'Properties',
    ),
    reports: t(
      'screens.settings.personalTokens.form.resources.reports',
      'Reports',
    ),
  };
}
