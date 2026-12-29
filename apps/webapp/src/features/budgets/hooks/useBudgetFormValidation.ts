import { FormValidateInput } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import { BudgetFormValues } from '../components/BudgetFormFields';

/** Validation rules shared by the new and edit budget forms. */
export function useBudgetFormValidation(): FormValidateInput<BudgetFormValues> {
  const { t } = useTranslation();

  return {
    name: (value) =>
      value.trim().length < 2
        ? t('screens.budgets.create.form.name.error', 'Name is too short')
        : null,
    amount: (value) =>
      value <= 0
        ? t(
            'screens.budgets.create.form.amount.error',
            'Amount must be positive',
          )
        : null,
    currency: (value) =>
      value
        ? null
        : t(
            'screens.budgets.create.form.currency.error',
            'Currency is required',
          ),
    colour: (value) =>
      value
        ? null
        : t(
            'screens.budgets.create.form.colorPicker.error',
            'Colour is required',
          ),
    categories: (value) =>
      value.length === 0
        ? t(
            'screens.budgets.create.form.categories.error',
            'Select at least one category',
          )
        : null,
  };
}
