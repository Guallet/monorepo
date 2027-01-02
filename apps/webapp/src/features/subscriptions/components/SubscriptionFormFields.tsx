import { CurrencyPicker } from '@/components/CurrencyPicker/CurrencyPicker';
import { AmountInput } from '@/components/Forms/AmountInput';
import { FormCard } from '@/components/Forms/FormCard';
import { FormSection } from '@/components/Forms/FormSection';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { AccountInput } from '@/features/accounts/components/AccountInput';
import { useIsMobile } from '@/hooks/useIsMobile';
import { RecurrenceCadence, RecurringPaymentType } from '@guallet/api-client';
import { Currency } from '@guallet/money';
import {
  Group,
  SegmentedControl,
  Select,
  SimpleGrid,
  Text,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { UseFormReturnType } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import { SubscriptionFormValues } from '../models/subscriptionForm';

interface SubscriptionFormFieldsProps {
  form: UseFormReturnType<SubscriptionFormValues>;
  /**
   * New subscriptions need a first payment date. Saved ones may have none,
   * so editing keeps it optional and lets the user clear it.
   */
  requireStartDate?: boolean;
}

/** Fields shared by the new and edit subscription screens. */
export function SubscriptionFormFields({
  form,
  requireStartDate = false,
}: Readonly<SubscriptionFormFieldsProps>) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const defaultCurrency = useDefaultCurrency();
  const { values } = form;
  const currency = Currency.fromISOCode(values.currency ?? defaultCurrency);

  return (
    <FormCard>
      <FormSection>
        <SegmentedControl
          aria-label={t('screens.subscriptions.form.typeLabel', 'Payment type')}
          value={values.type}
          onChange={(value) =>
            form.setFieldValue('type', value as RecurringPaymentType)
          }
          orientation={isMobile ? 'vertical' : 'horizontal'}
          fullWidth={isMobile}
          style={{ alignSelf: isMobile ? 'stretch' : 'flex-start' }}
          data={[
            {
              value: RecurringPaymentType.SUBSCRIPTION,
              label: t(
                'screens.subscriptions.form.type.subscription',
                'Subscription',
              ),
            },
            {
              value: RecurringPaymentType.REGULAR_PAYMENT,
              label: t(
                'screens.subscriptions.form.type.regularPayment',
                'Regular payment',
              ),
            },
            {
              value: RecurringPaymentType.REGULAR_INCOME,
              label: t(
                'screens.subscriptions.form.type.regularIncome',
                'Regular income',
              ),
            },
          ]}
        />
        <Group align="flex-end" gap="lg" wrap="wrap">
          <AmountInput
            required
            label={t('screens.subscriptions.form.amount.label', 'Amount')}
            currency={currency}
            tone={
              values.type === RecurringPaymentType.REGULAR_INCOME
                ? 'positive'
                : 'negative'
            }
            min={0}
            style={{ flex: '1 1 220px' }}
            {...form.getInputProps('amount')}
          />
          <CurrencyPicker
            name="currency"
            required
            label={t('screens.subscriptions.form.currency.label', 'Currency')}
            description={null}
            value={values.currency}
            onValueChanged={(newValue) =>
              form.setFieldValue('currency', newValue)
            }
            error={form.errors.currency}
            style={{ flex: '0 1 220px' }}
          />
        </Group>
      </FormSection>
      <FormSection>
        <TextInput
          required
          label={t('screens.subscriptions.form.name.label', 'Name')}
          placeholder={t(
            'screens.subscriptions.form.name.placeholder',
            'For example, Netflix or gym membership',
          )}
          {...form.getInputProps('name')}
        />
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
          <Select
            required
            label={t('screens.subscriptions.form.cadence.label', 'Frequency')}
            allowDeselect={false}
            data={[
              {
                value: RecurrenceCadence.WEEKLY,
                label: t('screens.subscriptions.form.cadence.weekly', 'Weekly'),
              },
              {
                value: RecurrenceCadence.BIWEEKLY,
                label: t(
                  'screens.subscriptions.form.cadence.biweekly',
                  'Every two weeks',
                ),
              },
              {
                value: RecurrenceCadence.MONTHLY,
                label: t(
                  'screens.subscriptions.form.cadence.monthly',
                  'Monthly',
                ),
              },
              {
                value: RecurrenceCadence.QUARTERLY,
                label: t(
                  'screens.subscriptions.form.cadence.quarterly',
                  'Quarterly',
                ),
              },
              {
                value: RecurrenceCadence.YEARLY,
                label: t('screens.subscriptions.form.cadence.yearly', 'Yearly'),
              },
            ]}
            {...form.getInputProps('cadence')}
          />
          <DateInput
            required={requireStartDate}
            clearable={!requireStartDate}
            label={t(
              'screens.subscriptions.form.startDate.label',
              'First payment',
            )}
            placeholder={t(
              'screens.subscriptions.form.startDate.placeholder',
              'Select a date',
            )}
            {...form.getInputProps('startDate')}
          />
        </SimpleGrid>
        <AccountInput
          label={
            <>
              {t('screens.subscriptions.form.account.label', 'Account')}{' '}
              <Text span size="sm" c="dimmed" fw={400}>
                {t('screens.subscriptions.form.optional', '(optional)')}
              </Text>
            </>
          }
          {...form.getInputProps('accountId')}
        />
        <TextInput
          label={
            <>
              {t('screens.subscriptions.form.imageUrl.label', 'Logo URL')}{' '}
              <Text span size="sm" c="dimmed" fw={400}>
                {t('screens.subscriptions.form.optional', '(optional)')}
              </Text>
            </>
          }
          placeholder="https://example.com/logo.png"
          {...form.getInputProps('imageUrl')}
        />
      </FormSection>
    </FormCard>
  );
}
