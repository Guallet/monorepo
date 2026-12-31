import { FormScreen } from '@/components/Forms/FormScreen';
import { DeleteDialogConfirmation } from '@/components/Dialogs/DeleteDialogConfirmation';
import { UpdateTransactionRequest } from '@guallet/api-client';
import { useTransaction, useTransactionMutations } from '@guallet/api-react';
import { FormDangerZone } from '@/components/Forms/FormDangerZone';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  TransactionFormData,
  TransactionFormFields,
} from '../components/TransactionFormFields';
import {
  createTransactionFormSchema,
  fromTransactionDay,
  getToday,
  toTransactionDay,
} from '../models/transactionForm';
import { TransactionPreview } from '../components/TransactionPreview';

interface EditTransactionScreenProps {
  transactionId: string;
}

export function EditTransactionScreen({
  transactionId,
}: Readonly<EditTransactionScreenProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { transaction, isLoading } = useTransaction(transactionId);
  const { updateTransactionMutation, deleteTransactionMutation } =
    useTransactionMutations();
  const syncedTransactionIdRef = useRef<string | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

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

  useEffect(() => {
    if (transaction && syncedTransactionIdRef.current !== transaction.id) {
      form.setValues({
        type: transaction.amount >= 0 ? 'income' : 'expense',
        accountId: transaction.accountId,
        description: transaction.description,
        notes: transaction.notes ?? '',
        amount: Math.abs(transaction.amount),
        currency: transaction.currency ?? null,
        date: toTransactionDay(transaction.date),
        categoryId: transaction.categoryId ?? null,
      });
      syncedTransactionIdRef.current = transaction.id;
    }
  }, [form, transaction]);

  async function onFormSubmit(data: TransactionFormData) {
    const isDateChanged =
      !transaction || data.date !== toTransactionDay(transaction.date);
    try {
      const request: UpdateTransactionRequest = {
        accountId: data.accountId,
        description: data.description,
        notes: data.notes ?? '',
        amount: data.type === 'income' ? data.amount : -data.amount,
        currency: data.currency,
        // Left out when unchanged, to keep the time some transactions have.
        ...(isDateChanged && { date: fromTransactionDay(data.date) }),
        categoryId: data.categoryId ?? null,
      };
      await updateTransactionMutation.mutateAsync({
        id: transactionId,
        request,
      });
      notifications.show({
        message: t(
          'screens.transactions.edit.notifications.update.success.message',
          'Transaction updated successfully.',
        ),
        color: 'green',
      });
      navigate({ to: '/transactions' });
    } catch {
      notifications.show({
        title: t(
          'screens.transactions.edit.notifications.update.error.title',
          'Error',
        ),
        message: t(
          'screens.transactions.edit.notifications.update.error.message',
          'Failed to update transaction.',
        ),
        color: 'red',
      });
    }
  }

  async function onDeleteTransaction() {
    try {
      await deleteTransactionMutation.mutateAsync({ id: transactionId });
      notifications.show({
        message: t(
          'screens.transactions.edit.notifications.delete.success.message',
          'Transaction deleted successfully.',
        ),
        color: 'green',
      });
      navigate({ to: '/transactions' });
    } catch {
      notifications.show({
        title: t(
          'screens.transactions.edit.notifications.delete.error.title',
          'Error',
        ),
        message: t(
          'screens.transactions.edit.notifications.delete.error.message',
          'Failed to delete transaction.',
        ),
        color: 'red',
      });
    }
  }

  const values = form.values;

  return (
    <FormScreen
      eyebrow={t('screens.transactions.eyebrow', 'Transactions')}
      title={t('screens.transactions.edit.title', 'Edit transaction')}
      onSubmit={form.onSubmit(onFormSubmit)}
      onClose={() => navigate({ to: '/transactions' })}
      submitLabel={t(
        'screens.transactions.edit.form.submitButton.label',
        'Save changes',
      )}
      isSubmitting={updateTransactionMutation.isPending}
      isLoading={isLoading}
      aside={
        transaction && (
          <TransactionPreview
            accountId={values.accountId}
            description={values.description}
            amount={values.type === 'income' ? values.amount : -values.amount}
            currency={values.currency ?? transaction.currency}
            date={values.date}
            categoryId={values.categoryId ?? null}
          />
        )
      }
    >
      <DeleteDialogConfirmation
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={onDeleteTransaction}
        title={t(
          'screens.transactions.edit.deleteDialog.title',
          'Delete transaction',
        )}
        message={t(
          'screens.transactions.edit.deleteDialog.message',
          'Are you sure you want to delete this transaction?',
        )}
      />
      <TransactionFormFields form={form} />
      <FormDangerZone
        title={t(
          'screens.transactions.edit.dangerZone.title',
          'Delete transaction',
        )}
        description={t(
          'screens.transactions.edit.dangerZone.description',
          'Removes it from your accounts and reports. This cannot be undone.',
        )}
        actionLabel={t(
          'screens.transactions.edit.form.deleteButton.label',
          'Delete',
        )}
        onAction={() => setIsDeleteDialogOpen(true)}
        loading={deleteTransactionMutation.isPending}
      />
    </FormScreen>
  );
}
