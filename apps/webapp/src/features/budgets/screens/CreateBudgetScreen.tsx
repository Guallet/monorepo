import { FormHintCard } from '@/components/Forms/FormHintCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { useAccounts, useBudgetMutations } from '@guallet/api-react';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  BudgetFormFields,
  BudgetFormValues,
} from '../components/BudgetFormFields';
import { BudgetPreview } from '../components/BudgetPreview';
import { useBudgetFormValidation } from '../hooks/useBudgetFormValidation';
import { COLOUR_SWATCHES } from '@/components/ColourSwatchPicker/colourSwatches';

export function CreateBudgetScreen() {
  const { t } = useTranslation();
  const { createBudgetMutation } = useBudgetMutations();
  const { accounts } = useAccounts();
  const navigate = useNavigate();
  const defaultCurrency = useDefaultCurrency();
  const validate = useBudgetFormValidation();

  const form = useForm<BudgetFormValues>({
    initialValues: {
      name: '',
      amount: 0,
      currency: defaultCurrency,
      colour: COLOUR_SWATCHES[0],
      icon: '',
      categories: [],
    },
    validate,
  });

  const handleSubmit = (values: BudgetFormValues) => {
    createBudgetMutation.mutate(
      {
        request: {
          name: values.name,
          amount: values.amount,
          currency: values.currency,
          colour: values.colour || undefined,
          icon: values.icon || undefined,
          categories: values.categories.map((c) => c.id),
        },
      },
      {
        onSuccess: () => {
          notifications.show({
            message: t(
              'screens.budgets.create.notifications.success.message',
              'Budget created successfully.',
            ),
            color: 'green',
          });
          navigate({ to: '/budgets' });
        },
        onError: () => {
          notifications.show({
            title: t(
              'screens.budgets.create.notifications.error.title',
              'Could not create budget',
            ),
            message: t(
              'screens.budgets.create.notifications.error.message',
              'Something went wrong. Please try again.',
            ),
            color: 'red',
          });
        },
      },
    );
  };

  const { values } = form;

  return (
    <FormScreen
      eyebrow={t('screens.budgets.eyebrow', 'Budgets')}
      title={t('screens.budgets.create.title', 'New budget')}
      description={t(
        'screens.budgets.create.description',
        'Set a spending limit for one or more categories.',
      )}
      onSubmit={form.onSubmit(handleSubmit)}
      onClose={() => navigate({ to: '/budgets' })}
      submitLabel={t(
        'screens.budgets.create.form.submitButton.label',
        'Create budget',
      )}
      isSubmitting={createBudgetMutation.isPending}
      aside={
        <>
          <BudgetPreview
            name={values.name}
            amount={values.amount}
            spent={0}
            currency={values.currency}
            colour={values.colour}
            icon={values.icon}
          />
          <FormHintCard
            variant="info"
            title={t(
              'screens.budgets.create.hint.title',
              'Budgets reset every month',
            )}
          >
            {t(
              'screens.budgets.create.hint.description',
              'Spending in the chosen categories counts from the first day of each month. Set the limit a little below what you usually spend to save more.',
            )}
          </FormHintCard>
        </>
      }
    >
      <BudgetFormFields
        form={form}
        currencies={[
          ...accounts.map((account) => account.currency),
          defaultCurrency,
        ]}
      />
    </FormScreen>
  );
}
