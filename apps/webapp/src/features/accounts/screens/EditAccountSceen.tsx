import { CurrencyPicker } from '@/components/CurrencyPicker/CurrencyPicker';
import { AmountInput } from '@/components/Forms/AmountInput';
import { FormCard } from '@/components/Forms/FormCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { FormSection } from '@/components/Forms/FormSection';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { AccountTypeDto, getAccountConflict } from '@guallet/api-client';
import { useAccount, useAccountMutations } from '@guallet/api-react';
import { Currency } from '@guallet/money';
import {
  Checkbox,
  Group,
  Input,
  Select,
  SimpleGrid,
  Text,
  TextInput,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { InstitutionPicker } from '../components/AddAccountWizard/InstitutionPicker';
import { getAccountTypeTitleSingular } from '../models/Account';
import {
  EditAccountFormData,
  createEditAccountFormDataSchema,
  toUpdateAccountRequest,
} from '../models/editAccountForm';
import { isSameCurrency } from '../models/isSameCurrency';

interface EditAccountScreenProps {
  accountId: string;
}

export function EditAccountScreen({
  accountId,
}: Readonly<EditAccountScreenProps>) {
  const { t } = useTranslation();
  const { account, isLoading } = useAccount(accountId);
  const defaultCurrency = useDefaultCurrency();
  const navigate = useNavigate();
  const { updateAccountMutation } = useAccountMutations();

  const form = useForm<EditAccountFormData>({
    initialValues: {
      name: account?.name ?? '',
      account_type: account?.type ?? AccountTypeDto.CURRENT_ACCOUNT,
      currency: account?.currency ?? defaultCurrency,
      balance: account?.balance.amount ?? 0,
      balanceTransactionCheck: true,
      institution_id: account?.institutionId ?? null,
    },
    validate: zod4Resolver(createEditAccountFormDataSchema(t)),
  });
  const { values } = form;
  const currency = Currency.fromISOCode(values.currency);
  // Balances in two currencies have no difference to record.
  const isCurrencyChanged =
    account != null && !isSameCurrency(account.currency, values.currency);

  // Copy the account into the form once it loads. useForm returns a new object
  // every render, so without this guard each render would undo the user's edits.
  const loadedAccountId = useRef<string | null>(null);
  useEffect(() => {
    if (account && loadedAccountId.current !== account.id) {
      loadedAccountId.current = account.id;
      const loaded = {
        name: account.name,
        account_type: account.type,
        currency: account.currency,
        balance: account.balance.amount,
        balanceTransactionCheck: true,
        institution_id: account.institutionId ?? null,
      };
      // What the edits are compared with when saving.
      form.setInitialValues(loaded);
      form.setValues(loaded);
    }
  }, [account, form]);

  const accountTypes = Object.values(AccountTypeDto).map((type) => ({
    label: getAccountTypeTitleSingular(type),
    value: type,
  }));

  async function onFormSubmit(data: EditAccountFormData) {
    try {
      const updatedAccount = await updateAccountMutation.mutateAsync({
        id: accountId,
        request: toUpdateAccountRequest(data, form.getInitialValues()),
      });
      notifications.show({
        message: t(
          'feature.accounts.edit.notifications.success',
          '{{name}} updated successfully.',
          { name: updatedAccount.name },
        ),
        color: 'green',
      });
      navigate({ to: '/accounts/$id', params: { id: updatedAccount.id } });
    } catch (error) {
      console.error('Error updating the account', error);
      const conflict = await getAccountConflict(error);
      let message = t(
        'feature.accounts.edit.notifications.error.message',
        'A network or server error occurred. Please try again.',
      );
      if (conflict === 'property') {
        message = t(
          'feature.accounts.edit.notifications.error.linkedToProperty',
          'This mortgage is linked to a property. Unlink it there before you change its type or currency.',
        );
      }
      if (conflict === 'savingGoal') {
        message = t(
          'feature.accounts.edit.notifications.error.linkedToSavingGoal',
          'This account shares a saving goal with other accounts. Unlink it from the goal before you change its currency.',
        );
      }
      notifications.show({
        title: t(
          'feature.accounts.edit.notifications.error.title',
          'Could not update account',
        ),
        message,
        color: 'red',
      });
    }
  }

  const goBack = () =>
    navigate({ to: '/accounts/$id', params: { id: accountId } });

  return (
    <FormScreen
      eyebrow={t('feature.accounts.eyebrow', 'Accounts')}
      title={t('feature.accounts.edit.title', 'Edit account')}
      onSubmit={form.onSubmit(onFormSubmit)}
      onClose={goBack}
      submitLabel={t('feature.accounts.edit.submitButton', 'Save changes')}
      isSubmitting={updateAccountMutation.isPending}
      isLoading={isLoading}
    >
      <FormCard>
        <FormSection>
          <TextInput
            key={form.key('name')}
            required
            label={t('feature.accounts.edit.fields.name.label', 'Account name')}
            placeholder={t(
              'feature.accounts.edit.fields.name.placeholder',
              'For example, joint current account',
            )}
            {...form.getInputProps('name')}
          />
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="md">
            <Select
              key={form.key('account_type')}
              required
              searchable
              allowDeselect={false}
              label={t(
                'feature.accounts.edit.fields.type.label',
                'Account type',
              )}
              data={accountTypes}
              {...form.getInputProps('account_type')}
              onChange={(value) => {
                if (!value) return;
                form.setFieldValue('account_type', value as AccountTypeDto);
              }}
            />
            <Input.Wrapper
              label={
                <>
                  {t(
                    'feature.accounts.edit.fields.institution.label',
                    'Institution',
                  )}{' '}
                  <Text component="span" size="sm" c="dimmed" fw={400}>
                    {t('feature.accounts.edit.fields.optional', '(optional)')}
                  </Text>
                </>
              }
            >
              <InstitutionPicker
                value={values.institution_id}
                onChange={(id) => form.setFieldValue('institution_id', id)}
              />
            </Input.Wrapper>
          </SimpleGrid>
        </FormSection>
        <FormSection
          title={t('feature.accounts.edit.sections.balance.title', 'Balance')}
          description={t(
            'feature.accounts.edit.fields.balance.description',
            'What the account holds today.',
          )}
        >
          <Group align="flex-end" gap="lg" wrap="wrap">
            <AmountInput
              key={form.key('balance')}
              required
              aria-label={t(
                'feature.accounts.edit.fields.balance.label',
                'Balance',
              )}
              currency={currency}
              tone={values.balance < 0 ? 'negative' : 'default'}
              allowNegative
              style={{ flex: '1 1 220px' }}
              {...form.getInputProps('balance')}
            />
            <CurrencyPicker
              name="currency"
              required
              label={t(
                'feature.accounts.edit.fields.currency.label',
                'Currency',
              )}
              description={null}
              value={values.currency}
              onValueChanged={(newValue) => {
                form.setFieldValue('currency', newValue ?? defaultCurrency);
              }}
              style={{ flex: '0 1 220px' }}
            />
          </Group>
          <Checkbox
            label={t(
              'feature.accounts.edit.fields.balanceTransaction.label',
              'Create a transaction to sync the balance',
            )}
            description={
              isCurrencyChanged
                ? t(
                    'feature.accounts.edit.fields.balanceTransaction.currencyChanged',
                    'Not available when you change the currency.',
                  )
                : t(
                    'feature.accounts.edit.fields.balanceTransaction.description',
                    'Records a transaction to match the new balance, keeping history accurate.',
                  )
            }
            disabled={isCurrencyChanged}
            checked={values.balanceTransactionCheck && !isCurrencyChanged}
            onChange={(e) =>
              form.setFieldValue(
                'balanceTransactionCheck',
                e.currentTarget.checked,
              )
            }
          />
        </FormSection>
      </FormCard>
    </FormScreen>
  );
}
