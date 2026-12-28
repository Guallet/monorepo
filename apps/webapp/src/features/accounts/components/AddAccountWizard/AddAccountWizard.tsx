import { StepBankImport } from './StepBankImport';
import {
  AccountTypeDto,
  BankProvider,
  CreateAccountRequest,
} from '@guallet/api-client';
import { useAccountMutations } from '@guallet/api-react';
import { Card, Container } from '@mantine/core';
import { useTheme } from '@guallet/ui-react';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import {
  createAccountFormDataSchema,
  AddAccountFormData,
  getAccountProperties,
} from '../../screens/addAccountFormSchema';
import { StepChooseMethod } from './StepChooseMethod';
import { StepManualDetails } from './StepManualDetails';
import { StepManualSuccess } from './StepManualSuccess';
import { StepManualType } from './StepManualType';

type WizardStep =
  | 'method'
  | 'm-type'
  | 'm-details'
  | 'm-success'
  | 'bank-accounts';

interface AddAccountWizardProps {
  onDone: () => void;
  initialProvider?: BankProvider;
}

export function AddAccountWizard({
  onDone,
  initialProvider,
}: Readonly<AddAccountWizardProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const defaultCurrency = useDefaultCurrency();
  const [step, setStep] = useState<WizardStep>(
    initialProvider ? 'bank-accounts' : 'method',
  );
  const [providerId, setProviderId] = useState<BankProvider | null>(
    initialProvider ?? null,
  );
  const [createdAccountId, setCreatedAccountId] = useState<string | null>(null);

  const form = useForm<AddAccountFormData>({
    validate: zod4Resolver(createAccountFormDataSchema(t)),
    initialValues: {
      name: '',
      account_type: AccountTypeDto.CURRENT_ACCOUNT,
      currency: defaultCurrency,
      balance: 0,
      createInitialTransaction: true,
      currentAccountNumber: '',
      currentSortCode: '',
      currentOverdraftLimit: null,
      creditCardAccountNumber: '',
      creditCardInterestRate: null,
      creditCardCreditLimit: null,
      creditCardCycleDay: null,
      savingsInterestRate: null,
      mortgagePropertyValue: null,
      mortgageAmount: null,
      mortgageInterestRate: null,
      mortgageTermLength: null,
      loanAmount: null,
      loanInterestRate: null,
      loanTermLength: null,
    },
  });

  const { createAccountMutation } = useAccountMutations();

  function resetAndRestart() {
    setStep('method');
    setCreatedAccountId(null);
    form.reset();
  }

  async function handleSaveAccount() {
    const currency = form.values.currency;
    if (!currency) {
      notifications.show({
        title: t(
          'feature.accounts.add.errors.currencyRequired.title',
          'Currency required',
        ),
        message: t(
          'feature.accounts.add.errors.currencyRequired.message',
          'Please select a currency for the account.',
        ),
        color: 'red',
      });
      return;
    }

    const request: CreateAccountRequest = {
      name: form.values.name,
      type: form.values.account_type,
      currency,
      initial_balance: form.values.balance,
      create_balance_transaction: form.values.createInitialTransaction,
      institution_id: form.values.institution_id ?? undefined,
      properties: getAccountProperties(form.values),
    };

    try {
      const newAccount = await createAccountMutation.mutateAsync({ request });
      setCreatedAccountId(newAccount.id);
      notifications.show({
        message: t(
          'feature.accounts.add.notifications.success',
          '{{name}} created successfully.',
          { name: newAccount.name },
        ),
        color: 'green',
      });
      setStep('m-success');
    } catch {
      notifications.show({
        title: t(
          'feature.accounts.add.notifications.error.title',
          'Could not create account',
        ),
        message: t(
          'feature.accounts.add.notifications.error.message',
          'A network or server error occurred. Please try again.',
        ),
        color: 'red',
      });
    }
  }

  return (
    <Container size="sm" px={spacing.none}>
      <Card
        withBorder
        shadow="sm"
        radius="lg"
        p={{ base: spacing.md, sm: spacing.lg }}
      >
        {step === 'method' && (
          <StepChooseMethod
            onChoose={(method) => {
              if (method === 'manual') setStep('m-type');
              else {
                setProviderId(method);
                setStep('bank-accounts');
              }
            }}
          />
        )}
        {step === 'm-type' && (
          <StepManualType
            value={form.values.account_type}
            onChange={(type) => form.setFieldValue('account_type', type)}
            onNext={() => setStep('m-details')}
            onBack={() => setStep('method')}
          />
        )}
        {step === 'm-details' && (
          <StepManualDetails
            form={form}
            onNext={handleSaveAccount}
            onBack={() => setStep('m-type')}
          />
        )}
        {step === 'm-success' && (
          <StepManualSuccess
            form={form}
            accountId={createdAccountId}
            onDone={onDone}
            onAddAnother={resetAndRestart}
          />
        )}
        {step === 'bank-accounts' && providerId && (
          <StepBankImport
            key={providerId}
            providerId={providerId}
            onBack={() => setStep('method')}
            onDone={onDone}
          />
        )}
      </Card>
    </Container>
  );
}
