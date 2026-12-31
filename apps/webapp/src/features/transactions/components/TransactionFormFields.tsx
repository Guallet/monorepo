import { CurrencyPicker } from '@/components/CurrencyPicker/CurrencyPicker';
import { AccountInput } from '@/features/accounts/components/AccountInput';
import { CategoryPicker } from '@/features/categories/components/CategoryPicker/CategoryPicker';
import { CategoryDto } from '@guallet/api-client';
import { useAccounts, useCategory } from '@guallet/api-react';
import { Currency } from '@guallet/money';
import {
  Group,
  SegmentedControl,
  SimpleGrid,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { AmountInput } from '@/components/Forms/AmountInput';
import { FormCard } from '@/components/Forms/FormCard';
import { FormSection } from '@/components/Forms/FormSection';
import { DateInput } from '@mantine/dates';
import { UseFormReturnType } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';

export type TransactionFormData = {
  type: 'expense' | 'income';
  accountId: string;
  description: string;
  notes?: string | null;
  amount: number;
  currency: string | null;
  /** `YYYY-MM-DD`, the value Mantine date inputs give. */
  date: string;
  categoryId?: string | null;
};

interface TransactionFormFieldsProps {
  form: UseFormReturnType<TransactionFormData>;
}

export function TransactionFormFields({
  form,
}: Readonly<TransactionFormFieldsProps>) {
  const { t } = useTranslation();
  const { accounts } = useAccounts();
  const { category: selectedCategory } = useCategory(
    form.values.categoryId ?? null,
  );
  const defaultCurrency = useDefaultCurrency();

  const selectedCurrency = form.values.currency
    ? Currency.fromISOCode(form.values.currency)
    : Currency.fromISOCode(defaultCurrency);

  // Only when the user picks an account, never when a saved transaction loads:
  // its currency can differ from the account's, such as a payment abroad.
  function onAccountChanged(accountId: string | null) {
    const currencyOf = (id: string | null) =>
      accounts.find((account) => account.id === id)?.currency;
    const newCurrency = currencyOf(accountId);

    if (
      newCurrency &&
      (!form.values.currency ||
        newCurrency !== currencyOf(form.values.accountId))
    ) {
      form.setFieldValue('currency', newCurrency);
    }
    form.setFieldValue('accountId', accountId ?? '');
  }

  return (
    <FormCard>
      <FormSection>
        <SegmentedControl
          aria-label={t(
            'screens.transactions.form.typeLabel',
            'Transaction type',
          )}
          value={form.values.type}
          onChange={(value) =>
            form.setFieldValue('type', value as 'expense' | 'income')
          }
          data={[
            {
              value: 'expense',
              label: t('screens.transactions.form.type.moneyOut', 'Money out'),
            },
            {
              value: 'income',
              label: t('screens.transactions.form.type.moneyIn', 'Money in'),
            },
          ]}
          style={{ alignSelf: 'flex-start' }}
        />
        <Group align="flex-end" gap="lg" wrap="wrap">
          <AmountInput
            required
            label={t('screens.transactions.form.amount.label', 'Amount')}
            currency={selectedCurrency}
            tone={form.values.type === 'income' ? 'positive' : 'negative'}
            min={0}
            style={{ flex: '1 1 220px' }}
            {...form.getInputProps('amount')}
          />
          <CurrencyPicker
            name="currency"
            required
            value={form.values.currency}
            label={t('screens.transactions.form.currency.label', 'Currency')}
            description={null}
            onValueChanged={(newValue) => {
              form.setFieldValue('currency', newValue);
            }}
            style={{ flex: '0 1 220px' }}
          />
        </Group>
      </FormSection>
      <FormSection>
        <TextInput
          required
          label={t(
            'screens.transactions.form.description.label',
            'Description',
          )}
          placeholder={t(
            'screens.transactions.form.description.placeholder',
            'For example, Tesco Express',
          )}
          {...form.getInputProps('description')}
        />
        <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
          <AccountInput
            required
            label={t('screens.transactions.form.account.label', 'Account')}
            placeholder={t(
              'screens.transactions.form.account.placeholder',
              'Select an account',
            )}
            description={t(
              'screens.transactions.form.account.description',
              'The currency follows the account.',
            )}
            inputWrapperOrder={['label', 'input', 'description', 'error']}
            {...form.getInputProps('accountId')}
            onChange={onAccountChanged}
          />
          <DateInput
            required
            label={t('screens.transactions.form.date.label', 'Date')}
            placeholder={t(
              'screens.transactions.form.date.placeholder',
              'Select transaction date',
            )}
            maxDate={new Date()}
            {...form.getInputProps('date')}
          />
        </SimpleGrid>
        <CategoryPicker
          mode="single"
          label={t('screens.transactions.form.category.label', 'Category')}
          placeholder={t(
            'screens.transactions.form.category.placeholder',
            'Select a category',
          )}
          selectedCategory={selectedCategory ?? null}
          onSelectionChanged={(selectedCategoryValue: CategoryDto) => {
            form.setFieldValue('categoryId', selectedCategoryValue.id || null);
          }}
        />
      </FormSection>
      <FormSection>
        <Textarea
          label={
            <>
              {t('screens.transactions.form.notes.label', 'Notes')}{' '}
              <Text span size="sm" c="dimmed" fw={400}>
                {t('screens.transactions.form.notes.optional', '(optional)')}
              </Text>
            </>
          }
          autosize
          minRows={3}
          placeholder={t(
            'screens.transactions.form.notes.placeholder',
            'Anything you want to remember about this payment',
          )}
          {...form.getInputProps('notes')}
        />
      </FormSection>
    </FormCard>
  );
}
