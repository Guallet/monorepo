import { COLOUR_SWATCHES } from '@/components/ColourSwatchPicker/colourSwatches';
import { FormScreen } from '@/components/Forms/FormScreen';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { BudgetDto, CategoryDto } from '@guallet/api-client';
import {
  useAccounts,
  useBudget,
  useBudgetMutations,
  useCategories,
} from '@guallet/api-react';
import { Text } from '@mantine/core';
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

interface EditBudgetScreenProps {
  budgetId: string;
}

export function EditBudgetScreen({
  budgetId,
}: Readonly<EditBudgetScreenProps>) {
  const { t } = useTranslation();
  const { categories, isLoading: isCategoriesLoading } = useCategories();
  const { budget, isLoading: isBudgetLoading } = useBudget(budgetId);

  if (!isBudgetLoading && !isCategoriesLoading && !budget) {
    return (
      <BaseScreen title={t('screens.budgets.edit.title', 'Edit budget')}>
        <Text>{t('screens.budgets.edit.notFound', 'Budget not found.')}</Text>
      </BaseScreen>
    );
  }

  if (!budget || isCategoriesLoading) {
    return <BaseScreen isLoading>{null}</BaseScreen>;
  }

  return (
    <EditBudgetForm key={budget.id} budget={budget} categories={categories} />
  );
}

interface EditBudgetFormProps {
  budget: BudgetDto;
  categories: CategoryDto[];
}

function EditBudgetForm({ budget, categories }: Readonly<EditBudgetFormProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { accounts } = useAccounts();
  const { updateBudgetMutation } = useBudgetMutations();
  const validate = useBudgetFormValidation();

  const form = useForm<BudgetFormValues>({
    initialValues: {
      name: budget.name,
      amount: Number(budget.amount),
      currency: budget.currency,
      colour: budget.colour || COLOUR_SWATCHES[0],
      icon: budget.icon ?? '',
      categories: categories.filter((category) =>
        budget.categories.includes(category.id),
      ),
    },
    validate,
  });

  const goBack = () =>
    navigate({ to: '/budgets/$id', params: { id: budget.id } });

  const handleSubmit = (values: BudgetFormValues) => {
    updateBudgetMutation.mutate(
      {
        id: budget.id,
        request: {
          name: values.name,
          amount: values.amount,
          currency: values.currency,
          colour: values.colour || undefined,
          icon: values.icon || undefined,
          categories: values.categories.map((category) => category.id),
        },
      },
      {
        onSuccess: () => {
          notifications.show({
            message: t(
              'screens.budgets.edit.notifications.success',
              'Budget updated successfully.',
            ),
            color: 'green',
          });
          goBack();
        },
        onError: () => {
          notifications.show({
            title: t(
              'screens.budgets.edit.notifications.error.title',
              'Could not update budget',
            ),
            message: t(
              'screens.budgets.edit.notifications.error.message',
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
      title={t('screens.budgets.edit.title', 'Edit budget')}
      onSubmit={form.onSubmit(handleSubmit)}
      onClose={goBack}
      submitLabel={t('screens.budgets.edit.save', 'Save changes')}
      isSubmitting={updateBudgetMutation.isPending}
      aside={
        <BudgetPreview
          name={values.name}
          amount={values.amount}
          spent={Number(budget.spent ?? 0)}
          currency={values.currency}
          colour={values.colour}
          icon={values.icon}
        />
      }
    >
      <BudgetFormFields
        form={form}
        currencies={[
          ...accounts.map((account) => account.currency),
          budget.currency,
        ]}
      />
    </FormScreen>
  );
}
