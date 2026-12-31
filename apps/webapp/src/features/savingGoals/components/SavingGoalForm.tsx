import { SavingGoalDto } from '@guallet/api-client/src/savingGoals';
import { useAccounts, useSavingGoalMutations } from '@guallet/api-react';
import { Currency, Money } from '@guallet/money';
import { Group, Text, Textarea, TextInput } from '@mantine/core';
import { AmountInput } from '@/components/Forms/AmountInput';
import { FormCard } from '@/components/Forms/FormCard';
import { FormHintCard } from '@/components/Forms/FormHintCard';
import { FormScreen } from '@/components/Forms/FormScreen';
import { FormSection } from '@/components/Forms/FormSection';
import { AccountCardsPicker } from '@/features/accounts/components/AccountCardsPicker';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';
import { availableGoalAccountIds } from '../models/goalAccounts';
import { GoalDate, isSameGoalDate, targetDateUpdate } from '../models/goalDate';
import { descriptionUpdate } from '../models/goalDescription';
import { SavingGoalPreview } from './SavingGoalPreview';

interface SavingGoalFormProps {
  savingGoal?: SavingGoalDto;
  isLoading?: boolean;
  onSuccess?: (goal: SavingGoalDto) => void;
  onCancel: () => void;
}

interface FormValues {
  name: string;
  description: string;
  target_amount: number;
  target_date: GoalDate;
  accounts: string[];
}

/** Full-window form for a new or existing saving goal. */
function parseCurrency(code: string) {
  try {
    return Currency.fromISOCode(code);
  } catch {
    return null;
  }
}

export function SavingGoalForm({
  savingGoal,
  isLoading = false,
  onSuccess,
  onCancel,
}: Readonly<SavingGoalFormProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const defaultCurrency = useDefaultCurrency();
  const { accounts } = useAccounts();
  const { createSavingGoalMutation, updateSavingGoalMutation } =
    useSavingGoalMutations();

  const isEditing = !!savingGoal;

  const form = useForm<FormValues>({
    initialValues: {
      name: savingGoal?.name ?? '',
      description: savingGoal?.description ?? '',
      target_amount: savingGoal?.targetAmount ?? 0,
      target_date: savingGoal
        ? savingGoal.targetDate
          ? new Date(savingGoal.targetDate)
          : null
        : new Date(),
      accounts: savingGoal?.accounts ?? [],
    },
    validate: {
      name: (value) =>
        value.trim() === ''
          ? t('screens.savingGoals.form.fields.name.error', 'Name is required')
          : null,
      target_amount: (value, values) => {
        if (!Number.isFinite(value) || value <= 0) {
          return t(
            'screens.savingGoals.form.fields.targetAmount.error',
            'Target amount must be greater than 0',
          );
        }
        const code = accounts.find((account) =>
          values.accounts.includes(account.id),
        )?.currency;
        if (!code) return null;
        try {
          const currency = Currency.fromISOCode(code);
          if (
            Money.from({ amount: value, currency }).round().amount !== value
          ) {
            return t('screens.savingGoals.form.fields.targetAmount.precision', {
              defaultValue:
                'Enter no more than {{precision}} decimal places for {{currency}}.',
              precision: currency.decimalPlaces,
              currency: code,
            });
          }
        } catch {
          return t(
            'screens.savingGoals.form.fields.accounts.unsupported',
            'Select accounts with a supported currency.',
          );
        }
        return null;
      },
      accounts: (ids) => {
        const selected = accounts.filter((account) => ids.includes(account.id));
        if (selected.length === 0) {
          return t(
            'screens.savingGoals.form.fields.accounts.required',
            'Select at least one available account.',
          );
        }
        if (new Set(selected.map((account) => account.currency)).size !== 1) {
          return t(
            'screens.savingGoals.form.fields.accounts.currency',
            'Linked accounts must use the same currency.',
          );
        }
        return null;
      },
      target_date: (value) => {
        // An existing goal can have no date, or keep one that has passed.
        if (
          value === null ||
          (isEditing &&
            isSameGoalDate(value, form.getInitialValues().target_date))
        ) {
          return null;
        }
        return dayjs(value).isBefore(dayjs(), 'day')
          ? t(
              'screens.savingGoals.form.fields.targetDate.error',
              'Target date cannot be in the past',
            )
          : null;
      },
    },
  });

  const selectedCurrency = accounts.find((account) =>
    form.values.accounts.includes(account.id),
  )?.currency;
  const currencyCode =
    selectedCurrency ?? savingGoal?.currency ?? defaultCurrency;
  // Either code can be unsupported (settings accept any three letters), so
  // fall back step by step; validation explains it before submission.
  const currency =
    parseCurrency(currencyCode) ??
    parseCurrency(defaultCurrency) ??
    Currency.fromISOCode('GBP');

  // Older goals can have accounts in other currencies, which can't be added
  // without conversion. Validation asks to remove them before saving.
  const linkedTotal = accounts
    .filter(
      (account) =>
        form.values.accounts.includes(account.id) &&
        account.currency === currencyCode,
    )
    .reduce((total, account) => total + Number(account.balance.amount), 0);
  const target = Number(form.values.target_amount) || 0;
  const months = Math.max(
    1,
    Math.ceil(dayjs(form.values.target_date).diff(dayjs(), 'month', true)),
  );
  const perMonth = Money.from({
    amount: Math.max(0, target - linkedTotal) / months,
    currency,
  })
    .round()
    .format();

  const handleSubmit = async (values: FormValues) => {
    try {
      let result: SavingGoalDto;
      if (isEditing && savingGoal) {
        result = await updateSavingGoalMutation.mutateAsync({
          id: savingGoal.id,
          request: {
            name: values.name,
            ...descriptionUpdate(
              values.description,
              form.getInitialValues().description,
            ),
            targetAmount: values.target_amount,
            currency: selectedCurrency,
            ...targetDateUpdate(
              values.target_date,
              form.getInitialValues().target_date,
            ),
            accounts: availableGoalAccountIds(values.accounts, accounts),
          },
        });
        notifications.show({
          message: t(
            'screens.savingGoals.form.notifications.updated',
            'Saving goal updated successfully.',
          ),
          color: 'green',
        });
      } else {
        result = await createSavingGoalMutation.mutateAsync({
          request: {
            name: values.name,
            description: values.description || undefined,
            targetAmount: values.target_amount,
            currency: selectedCurrency,
            targetDate: values.target_date
              ? dayjs(values.target_date).toDate()
              : undefined,
            accounts: availableGoalAccountIds(values.accounts, accounts),
          },
        });
        notifications.show({
          message: t(
            'screens.savingGoals.form.notifications.created',
            'Saving goal created successfully.',
          ),
          color: 'green',
        });
      }
      onSuccess?.(result);
    } catch (error) {
      console.error('Failed to save saving goal:', error);
      notifications.show({
        title: t('screens.savingGoals.form.notifications.error.title', 'Error'),
        message: t(
          'screens.savingGoals.form.notifications.error.message',
          'Failed to save the saving goal. Please try again.',
        ),
        color: 'red',
      });
    }
  };

  const isSubmitting =
    createSavingGoalMutation.isPending || updateSavingGoalMutation.isPending;

  return (
    <FormScreen
      eyebrow={t('screens.savingGoals.eyebrow', 'Saving goals')}
      title={
        isEditing
          ? t('screens.savingGoals.edit.title', 'Edit saving goal')
          : t('screens.savingGoals.create.title', 'New saving goal')
      }
      description={
        isEditing
          ? undefined
          : t(
              'screens.savingGoals.create.description',
              'Put money aside for something specific and see how close you are.',
            )
      }
      onSubmit={form.onSubmit(handleSubmit)}
      onClose={onCancel}
      submitLabel={
        isEditing
          ? t('screens.savingGoals.form.updateButton', 'Save changes')
          : t('screens.savingGoals.form.createButton', 'Create goal')
      }
      isSubmitting={isSubmitting}
      isLoading={isLoading}
      aside={
        <>
          <SavingGoalPreview
            name={form.values.name}
            saved={linkedTotal}
            target={target}
            currency={currency.code}
          />
          {target > 0 && (form.values.target_date || linkedTotal >= target) && (
            <FormHintCard
              variant="info"
              title={
                linkedTotal >= target
                  ? t(
                      'screens.savingGoals.form.hint.reached',
                      'You have already reached this goal',
                    )
                  : t('screens.savingGoals.form.hint.perMonth', {
                      defaultValue: 'Put aside {{amount}} a month',
                      amount: perMonth,
                    })
              }
            >
              {linkedTotal < target &&
                t('screens.savingGoals.form.hint.perMonthDescription', {
                  defaultValue:
                    'That gets you to the target by {{date}}, {{count}} months from now.',
                  date: dayjs(form.values.target_date)
                    .toDate()
                    .toLocaleDateString(locale, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    }),
                  count: months,
                })}
            </FormHintCard>
          )}
        </>
      }
    >
      <FormCard>
        <FormSection>
          <TextInput
            required
            label={t(
              'screens.savingGoals.form.fields.name.label',
              'What are you saving for?',
            )}
            placeholder={t(
              'screens.savingGoals.form.fields.name.placeholder',
              'For example, emergency fund or new car',
            )}
            {...form.getInputProps('name')}
          />
          <Group align="flex-end" gap="lg" wrap="wrap">
            <AmountInput
              required
              label={t(
                'screens.savingGoals.form.fields.targetAmount.label',
                'Target amount',
              )}
              currency={currency}
              min={0}
              fixedDecimalScale={false}
              style={{ flex: '1 1 220px' }}
              {...form.getInputProps('target_amount')}
            />
            <DateInput
              required={!isEditing}
              clearable={isEditing}
              clearButtonProps={{
                'aria-label': t(
                  'screens.savingGoals.form.fields.targetDate.clear',
                  'Remove the date',
                ),
              }}
              label={
                <>
                  {t(
                    'screens.savingGoals.form.fields.targetDate.label',
                    'Reach it by',
                  )}
                  {isEditing && (
                    <Text span size="sm" c="dimmed" fw={400}>
                      {' '}
                      {t(
                        'screens.savingGoals.form.fields.optional',
                        '(optional)',
                      )}
                    </Text>
                  )}
                </>
              }
              minDate={new Date()}
              style={{ flex: '0 1 220px' }}
              {...form.getInputProps('target_date')}
            />
          </Group>
          <Textarea
            label={
              <>
                {t(
                  'screens.savingGoals.form.fields.description.label',
                  'Description',
                )}{' '}
                <Text span size="sm" c="dimmed" fw={400}>
                  {t('screens.savingGoals.form.fields.optional', '(optional)')}
                </Text>
              </>
            }
            placeholder={t(
              'screens.savingGoals.form.fields.description.placeholder',
              'For example, three months of essential spending',
            )}
            autosize
            minRows={2}
            {...form.getInputProps('description')}
          />
        </FormSection>
        <FormSection
          title={t(
            'screens.savingGoals.form.fields.accounts.label',
            'Linked accounts',
          )}
          description={t(
            'screens.savingGoals.form.fields.accounts.description',
            'Progress is the balance of these accounts.',
          )}
          meta={
            selectedCurrency &&
            t('screens.savingGoals.form.fields.accounts.linkedTotal', {
              defaultValue: '{{amount}} linked',
              amount: Money.from({ amount: linkedTotal, currency }).format(),
            })
          }
        >
          <AccountCardsPicker
            accounts={accounts}
            value={form.values.accounts}
            onChange={(ids) => form.setFieldValue('accounts', ids)}
            error={form.errors.accounts}
          />
        </FormSection>
      </FormCard>
    </FormScreen>
  );
}
