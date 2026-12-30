import {
  AccountTypeDto,
  type MoneyDto,
  type PropertyDto,
} from '@guallet/api-client';
import {
  useAccounts,
  useProperties,
  usePropertyMutations,
} from '@guallet/api-react';
import { SimpleGrid, Skeleton, Text, Textarea, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { CurrencyPicker } from '@/components/CurrencyPicker/CurrencyPicker';
import { FormCard } from '@/components/Forms/FormCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { FormSection } from '@/components/Forms/FormSection';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { AccountCardsPicker } from '@/features/accounts/components/AccountCardsPicker';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { isUnavailable } from '@/utils/isUnavailable';
import { isSameCurrency } from '@/utils/sumMoney';
import { today } from '../models/propertyDays';
import {
  propertyChanges,
  type PropertyFields,
} from '../models/propertyChanges';
import {
  type AmountValue,
  isAmountValid,
  toMoneyDto,
} from '../models/propertyMoney';
import { MoneyInput } from './MoneyInput';

interface PropertyFormProps {
  /** The property to edit; leave out to add one. */
  property?: PropertyDto;
  onSaved: (property: PropertyDto) => void;
  onCancel: () => void;
}

interface FormValues {
  name: string;
  address: string;
  notes: string;
  currency: string;
  purchaseDate: string | null;
  purchasePrice: AmountValue;
  purchaseCosts: AmountValue;
  /** Only for a new property; the details screen manages the others. */
  value: AmountValue;
  valuationDate: string | null;
  mortgageIds: string[];
}

const amountOf = (money: MoneyDto | null | undefined): AmountValue =>
  money?.amount ?? '';

const toFields = (values: FormValues): PropertyFields => ({
  name: values.name.trim(),
  address: values.address.trim() || null,
  notes: values.notes.trim() || null,
  purchaseDate: values.purchaseDate,
  purchasePrice: toMoneyDto(values.purchasePrice, values.currency),
  purchaseCosts: toMoneyDto(values.purchaseCosts, values.currency),
  mortgageIds: values.mortgageIds,
});

/** Full-window form for a new or existing property. */
export function PropertyForm({
  property,
  onSaved,
  onCancel,
}: Readonly<PropertyFormProps>) {
  const { t } = useTranslation();
  const defaultCurrency = useDefaultCurrency();
  const accountsQuery = useAccounts();
  const { accounts } = accountsQuery;
  const { properties } = useProperties();
  const { createPropertyMutation, updatePropertyMutation } =
    usePropertyMutations();
  const isEditing = !!property;

  const validateAmount = (amount: AmountValue, values: FormValues) =>
    isAmountValid(amount, values.currency)
      ? null
      : t('feature.properties.form.amount.invalid', 'Enter a valid amount');

  const form = useForm<FormValues>({
    initialValues: {
      name: property?.name ?? '',
      address: property?.address ?? '',
      notes: property?.notes ?? '',
      currency: property?.currentValue.currency ?? defaultCurrency,
      purchaseDate: property?.purchaseDate ?? null,
      purchasePrice: amountOf(property?.purchasePrice),
      purchaseCosts: amountOf(property?.purchaseCosts),
      value: '',
      valuationDate: today(),
      mortgageIds: property?.mortgageIds ?? [],
    },
    validate: {
      name: (name) =>
        name.trim() === ''
          ? t('feature.properties.form.name.required', 'Name is required')
          : null,
      purchasePrice: (price, values) => {
        if (price !== '') return validateAmount(price, values);
        if (values.purchaseCosts !== '') {
          return t(
            'feature.properties.form.purchasePrice.requiredForCosts',
            'Enter the price paid too',
          );
        }
        const hasValue = isEditing
          ? property.valuations.length > 0
          : values.value !== '';
        return hasValue
          ? null
          : t(
              'feature.properties.form.purchasePrice.required',
              'Enter the price paid or a current value',
            );
      },
      purchaseCosts: validateAmount,
      value: validateAmount,
      valuationDate: (date, values) =>
        values.value !== '' && !date
          ? t('feature.properties.form.valuationDate.required', 'Pick a date')
          : null,
    },
  });

  const { currency } = form.values;
  const linkedElsewhere = new Set(
    properties
      .filter(({ id }) => id !== property?.id)
      .flatMap(({ mortgageIds }) => mortgageIds),
  );
  const mortgages = accounts.filter(
    (account) =>
      account.type === AccountTypeDto.MORTGAGE &&
      !linkedElsewhere.has(account.id) &&
      // A bank sync can change the currency of a linked mortgage. It stays in
      // the list then, so it can be unlinked.
      (isSameCurrency(account.currency, currency) ||
        property?.mortgageIds.includes(account.id)),
  );

  const save = (values: FormValues) => {
    const fields = toFields(values);
    if (property) {
      return updatePropertyMutation.mutateAsync({
        id: property.id,
        request: propertyChanges(toFields(form.getInitialValues()), fields),
      });
    }
    const value = toMoneyDto(values.value, currency);
    return createPropertyMutation.mutateAsync({
      request: {
        ...fields,
        valuation:
          value && values.valuationDate
            ? { date: values.valuationDate, value }
            : null,
      },
    });
  };

  const handleSubmit = async (values: FormValues) => {
    try {
      const saved = await save(values);
      notifications.show({
        message: t('feature.properties.form.saved', 'Property saved.'),
        color: 'green',
      });
      onSaved(saved);
    } catch {
      notifications.show({
        message: t(
          'feature.properties.form.failed',
          "Couldn't save the property. Please try again.",
        ),
        color: 'red',
      });
    }
  };

  const optional = (
    <Text span size="sm" c="dimmed" fw={400}>
      {t('feature.properties.form.optional', '(optional)')}
    </Text>
  );

  return (
    <FormScreen
      eyebrow={t('feature.properties.form.eyebrow', 'Properties')}
      title={
        isEditing
          ? t('feature.properties.form.editTitle', 'Edit property')
          : t('feature.properties.form.newTitle', 'New property')
      }
      onSubmit={form.onSubmit(handleSubmit)}
      onClose={onCancel}
      submitLabel={
        isEditing
          ? t('feature.properties.form.update', 'Save changes')
          : t('feature.properties.form.create', 'Add property')
      }
      isSubmitting={
        createPropertyMutation.isPending || updatePropertyMutation.isPending
      }
    >
      <FormCard>
        <FormSection>
          <TextInput
            required
            label={t('feature.properties.form.name.label', 'Name')}
            placeholder={t(
              'feature.properties.form.name.placeholder',
              'For example, home or beach flat',
            )}
            {...form.getInputProps('name')}
          />
          <TextInput
            label={
              <>
                {t('feature.properties.form.address.label', 'Address')}{' '}
                {optional}
              </>
            }
            {...form.getInputProps('address')}
          />
          {!isEditing && (
            <CurrencyPicker
              name="currency"
              required
              label={t('feature.properties.form.currency.label', 'Currency')}
              description={t(
                'feature.properties.form.currency.description',
                'For all its amounts. It has to match the mortgage.',
              )}
              value={currency}
              onValueChanged={(code) => {
                if (!code) return;
                form.setFieldValue('currency', code);
                form.setFieldValue('mortgageIds', []);
              }}
            />
          )}
        </FormSection>
        {!isEditing && (
          <FormSection
            title={t('feature.properties.form.value.title', 'Current value')}
            description={t(
              'feature.properties.form.value.description',
              'Your best estimate today. Without one, the price paid counts as the value.',
            )}
          >
            <SimpleGrid cols={{ base: 1, xs: 2 }}>
              <MoneyInput
                currencyCode={currency}
                label={t('feature.properties.form.value.label', 'Value')}
                {...form.getInputProps('value')}
              />
              <DateInput
                maxDate={today()}
                label={t(
                  'feature.properties.form.valuationDate.label',
                  'Valued on',
                )}
                {...form.getInputProps('valuationDate')}
              />
            </SimpleGrid>
          </FormSection>
        )}
        <FormSection
          title={t('feature.properties.form.purchase.title', 'Purchase')}
          description={t(
            'feature.properties.form.purchase.description',
            'Used to work out your gain.',
          )}
        >
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            <MoneyInput
              currencyCode={currency}
              label={t(
                'feature.properties.form.purchasePrice.label',
                'Price paid',
              )}
              {...form.getInputProps('purchasePrice')}
            />
            <DateInput
              clearable
              clearButtonProps={{
                'aria-label': t(
                  'feature.properties.form.purchaseDate.clear',
                  'Remove the date',
                ),
              }}
              maxDate={property?.saleDate ?? today()}
              label={t(
                'feature.properties.form.purchaseDate.label',
                'Purchase date',
              )}
              {...form.getInputProps('purchaseDate')}
            />
            <MoneyInput
              currencyCode={currency}
              label={t(
                'feature.properties.form.purchaseCosts.label',
                'Purchase costs',
              )}
              description={t(
                'feature.properties.form.purchaseCosts.description',
                'Taxes, legal and agency fees.',
              )}
              {...form.getInputProps('purchaseCosts')}
            />
          </SimpleGrid>
        </FormSection>
        <FormSection
          title={t('feature.properties.form.mortgages.title', 'Mortgages')}
          description={t(
            'feature.properties.form.mortgages.description',
            'Link the mortgage accounts of this property to see your equity.',
          )}
        >
          {mortgages.length > 0 ? (
            <AccountCardsPicker
              // The list is filtered already. A linked mortgage in another
              // currency must not disable the ones that match the property.
              allowMixedCurrencies
              accounts={mortgages}
              value={form.values.mortgageIds}
              onChange={(ids) => form.setFieldValue('mortgageIds', ids)}
            />
          ) : isUnavailable(accountsQuery) ? (
            <LoadErrorAlert
              message={t(
                'feature.accounts.list.accountsError',
                "Couldn't load your accounts.",
              )}
              isRetrying={accountsQuery.isRefetching}
              onRetry={() => void accountsQuery.refetch()}
            />
          ) : accountsQuery.isLoading ? (
            <Skeleton h={56} radius="md" />
          ) : (
            <Text size="sm" c="dimmed">
              {t('feature.properties.form.mortgages.empty', {
                defaultValue:
                  'You have no free mortgage accounts in {{currency}}.',
                currency,
              })}
            </Text>
          )}
        </FormSection>
        <FormSection>
          <Textarea
            autosize
            minRows={2}
            label={
              <>
                {t('feature.properties.form.notes.label', 'Notes')} {optional}
              </>
            }
            {...form.getInputProps('notes')}
          />
        </FormSection>
      </FormCard>
    </FormScreen>
  );
}
