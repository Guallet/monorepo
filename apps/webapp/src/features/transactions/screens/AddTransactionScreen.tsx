import { FormHintCard } from '@/components/Forms/FormHintCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { useTransactionMutations } from '@guallet/api-react';
import { Anchor } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { Link, useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useTranslation } from 'react-i18next';
import { CreateTransactionRequest } from '@guallet/api-client';
import {
  TransactionFormData,
  TransactionFormFields,
} from '../components/TransactionFormFields';
import {
  createTransactionFormSchema,
  fromTransactionDay,
  getToday,
} from '../models/transactionForm';
import { TransactionPreview } from '../components/TransactionPreview';

export function AddTransactionScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { createTransactionMutation } = useTransactionMutations();
  const defaultCurrency = useDefaultCurrency();

  const form = useForm<TransactionFormData>({
    validate: zod4Resolver(createTransactionFormSchema(t)),
    initialValues: {
      type: 'expense',
      accountId: '',
      description: '',
      notes: '',
      amount: 0,
      currency: null,
      date: getToday(),
      categoryId: null,
    },
  });

  async function onFormSubmit(data: TransactionFormData): Promise<void> {
    const request = {
      accountId: data.accountId,
      description: data.description,
      notes: data.notes,
      amount: data.type === 'income' ? data.amount : -data.amount,
      currency: data.currency,
      date: fromTransactionDay(data.date),
      categoryId: data.categoryId,
    } as CreateTransactionRequest;

    await createTransactionMutation.mutateAsync(request, {
      onSuccess: () => {
        notifications.show({
          message: t(
            'screens.transactions.create.notifications.success.message',
            'Transaction created successfully.',
          ),
          color: 'green',
        });
        navigate({ to: '/transactions' });
      },
      onError: (error) => {
        console.error('Error creating transaction:', error);
        notifications.show({
          title: t(
            'screens.transactions.create.notifications.error.title',
            'Error',
          ),
          message: t(
            'screens.transactions.create.notifications.error.message',
            'Failed to create transaction.',
          ),
          color: 'red',
        });
      },
    });
  }

  const values = form.values;

  return (
    <FormScreen
      eyebrow={t('screens.transactions.eyebrow', 'Transactions')}
      title={t('screens.transactions.create.title', 'Add transaction')}
      description={t(
        'screens.transactions.create.description',
        'Record a payment or income your bank has not synced.',
      )}
      onSubmit={form.onSubmit(onFormSubmit)}
      onClose={() => navigate({ to: '/transactions' })}
      submitLabel={t(
        'screens.transactions.create.form.submitButton.label',
        'Save transaction',
      )}
      isSubmitting={createTransactionMutation.isPending}
      aside={
        <>
          <TransactionPreview
            accountId={values.accountId}
            description={values.description}
            amount={values.type === 'income' ? values.amount : -values.amount}
            currency={values.currency ?? defaultCurrency}
            date={values.date}
            categoryId={values.categoryId ?? null}
          />
          <FormHintCard
            title={t(
              'screens.transactions.create.hint.title',
              'Connected accounts sync on their own',
            )}
          >
            {t(
              'screens.transactions.create.hint.description',
              'Add transactions here for cash, or for accounts you track by hand. Rules you set up still suggest a category.',
            )}{' '}
            <Anchor component={Link} to="/accounts/new" size="xs" fw={600}>
              {t('screens.transactions.create.hint.link', 'Connect a bank')}
            </Anchor>
          </FormHintCard>
        </>
      }
    >
      <TransactionFormFields form={form} />
    </FormScreen>
  );
}
