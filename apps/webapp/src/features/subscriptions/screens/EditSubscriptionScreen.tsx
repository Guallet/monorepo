import { FormScreen } from '@/components/Forms/FormScreen';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import {
  RecurrenceCadence,
  RecurringPaymentType,
  UpdateSubscriptionRequest,
} from '@guallet/api-client';
import { useSubscription, useSubscriptionsMutations } from '@guallet/api-react';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SubscriptionFormFields } from '../components/SubscriptionFormFields';
import {
  SubscriptionFormValues,
  createSubscriptionFormSchema,
  fromApiDate,
  toApiDate,
} from '../models/subscriptionForm';

interface EditSubscriptionScreenProps {
  subscriptionId: string;
}

export function EditSubscriptionScreen({
  subscriptionId,
}: Readonly<EditSubscriptionScreenProps>) {
  const { t } = useTranslation();
  const { subscription, isLoading } = useSubscription(subscriptionId);
  const defaultCurrency = useDefaultCurrency();
  const navigate = useNavigate();
  const { updateSubscriptionMutation } = useSubscriptionsMutations();

  const form = useForm<SubscriptionFormValues>({
    initialValues: {
      name: '',
      amount: 0,
      currency: defaultCurrency,
      cadence: RecurrenceCadence.MONTHLY,
      type: RecurringPaymentType.SUBSCRIPTION,
      startDate: null,
      imageUrl: '',
      accountId: null,
    },
    validate: zod4Resolver(createSubscriptionFormSchema(t)),
  });

  // useForm returns a new object every render, so without this guard each render
  // would undo the user's edits.
  const loadedSubscriptionId = useRef<string | null>(null);
  // Undefined once nobody knows what is stored.
  const [savedAccountId, setSavedAccountId] = useState<string | null>();
  useEffect(() => {
    if (subscription && loadedSubscriptionId.current !== subscription.id) {
      loadedSubscriptionId.current = subscription.id;
      setSavedAccountId(subscription.accountId ?? null);
      form.setValues({
        name: subscription.name,
        amount: Number(subscription.amount),
        currency: subscription.currency,
        cadence: subscription.cadence,
        type: subscription.type,
        startDate: subscription.startDate
          ? fromApiDate(subscription.startDate)
          : null,
        imageUrl: subscription.imageUrl ?? '',
        accountId: subscription.accountId ?? null,
      });
    }
  }, [form, subscription]);

  async function onFormSubmit(data: SubscriptionFormValues) {
    const startDate = data.startDate ? toApiDate(data.startDate) : undefined;
    const originalStartDate = subscription?.startDate
      ? toApiDate(fromApiDate(subscription.startDate))
      : undefined;
    const request: UpdateSubscriptionRequest = {
      name: data.name,
      amount: data.amount,
      currency: data.currency ?? defaultCurrency,
      cadence: data.cadence,
      type: data.type,
      ...(startDate !== originalStartDate && {
        startDate: startDate ?? null,
      }),
      imageUrl: data.imageUrl || undefined,
      // An account that the user left alone can have changed elsewhere.
      ...(data.accountId !== savedAccountId && {
        accountId: data.accountId,
      }),
    };

    try {
      const updated = await updateSubscriptionMutation.mutateAsync({
        id: subscriptionId,
        request,
      });
      setSavedAccountId(data.accountId);
      notifications.show({
        message: t(
          'screens.subscriptions.edit.notifications.success',
          '{{name}} updated successfully.',
          { name: updated.name },
        ),
        color: 'green',
      });
      navigate({ to: '/subscriptions/$id', params: { id: updated.id } });
    } catch (error) {
      // The answer may be all that got lost, so the next try sends it again.
      if (request.accountId !== undefined) setSavedAccountId(undefined);
      console.error('Error updating subscription', error);
      notifications.show({
        title: t(
          'screens.subscriptions.edit.notifications.error.title',
          'Could not update subscription',
        ),
        message: t(
          'screens.subscriptions.edit.notifications.error.message',
          'A network or server error occurred. Please try again.',
        ),
        color: 'red',
      });
    }
  }

  const goBack = () =>
    navigate({ to: '/subscriptions/$id', params: { id: subscriptionId } });

  return (
    <FormScreen
      eyebrow={t('screens.subscriptions.eyebrow', 'Subscriptions')}
      title={t('screens.subscriptions.edit.title', 'Edit subscription')}
      onSubmit={form.onSubmit(onFormSubmit)}
      onClose={goBack}
      submitLabel={t('screens.subscriptions.edit.submitButton', 'Save changes')}
      isSubmitting={updateSubscriptionMutation.isPending}
      isLoading={isLoading}
    >
      <SubscriptionFormFields form={form} />
    </FormScreen>
  );
}
