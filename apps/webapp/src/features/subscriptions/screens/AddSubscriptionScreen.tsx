import { FormScreen } from '@/components/Forms/FormScreen';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import {
  CreateSubscriptionRequest,
  RecurrenceCadence,
  RecurringPaymentType,
} from '@guallet/api-client';
import { useSubscriptionsMutations } from '@guallet/api-react';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { SubscriptionFormFields } from '../components/SubscriptionFormFields';
import {
  SubscriptionFormValues,
  createSubscriptionFormSchema,
  toApiDate,
} from '../models/subscriptionForm';

const createNewSubscriptionSchema = (t: TFunction) =>
  createSubscriptionFormSchema(t).refine(
    (values) => values.startDate !== null,
    {
      path: ['startDate'],
      message: t(
        'screens.subscriptions.form.validation.startDate',
        'Start date is required',
      ),
    },
  );

export function AddSubscriptionScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { createSubscriptionMutation } = useSubscriptionsMutations();
  const defaultCurrency = useDefaultCurrency();

  const form = useForm<SubscriptionFormValues>({
    validate: zod4Resolver(createNewSubscriptionSchema(t)),
    initialValues: {
      name: '',
      amount: 0,
      currency: defaultCurrency,
      cadence: RecurrenceCadence.MONTHLY,
      type: RecurringPaymentType.SUBSCRIPTION,
      startDate: new Date(),
      imageUrl: '',
      accountId: null,
    },
  });

  async function onFormSubmit(data: SubscriptionFormValues): Promise<void> {
    if (data.currency === null) {
      notifications.show({
        title: t(
          'screens.subscriptions.create.errors.currencyRequired.title',
          'Currency required',
        ),
        message: t(
          'screens.subscriptions.create.errors.currencyRequired.message',
          'Please select a currency for the subscription.',
        ),
        color: 'red',
      });
      return;
    }

    const request: CreateSubscriptionRequest = {
      name: data.name,
      amount: data.amount,
      currency: data.currency ?? defaultCurrency,
      cadence: data.cadence,
      type: data.type,
      startDate: toApiDate(data.startDate ?? new Date()),
      imageUrl: data.imageUrl || undefined,
      accountId: data.accountId ?? undefined,
    };

    try {
      const newSubscription = await createSubscriptionMutation.mutateAsync({
        request,
      });
      notifications.show({
        message: t(
          'screens.subscriptions.create.notifications.success',
          '{{name}} created successfully.',
          { name: newSubscription.name },
        ),
        color: 'green',
      });
      navigate({
        to: '/subscriptions/$id',
        params: { id: newSubscription.id },
      });
    } catch (error) {
      console.error('Error creating subscription', error);
      notifications.show({
        title: t(
          'screens.subscriptions.create.notifications.error.title',
          'Could not create subscription',
        ),
        message: t(
          'screens.subscriptions.create.notifications.error.message',
          'A network or server error occurred. Please try again.',
        ),
        color: 'red',
      });
    }
  }

  return (
    <FormScreen
      eyebrow={t('screens.subscriptions.eyebrow', 'Subscriptions')}
      title={t('screens.subscriptions.create.title', 'New subscription')}
      description={t(
        'screens.subscriptions.create.description',
        'Track a bill, membership or income that repeats.',
      )}
      onSubmit={form.onSubmit(onFormSubmit)}
      onClose={() => navigate({ to: '/subscriptions' })}
      submitLabel={t(
        'screens.subscriptions.create.submitButton',
        'Create subscription',
      )}
      isSubmitting={createSubscriptionMutation.isPending}
    >
      <SubscriptionFormFields form={form} requireStartDate />
    </FormScreen>
  );
}
