import { CategoryPicker } from '@/components/category-picker/CategoryPicker';
import { CurrencyInput } from '@/components/CurrencyInput';
import { SelectionSheet } from '@/components/ui/SelectionSheet';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import {
  type Transaction,
  useAccounts,
  useCategories,
  useTransactionMutations,
} from '@guallet/api-react';
import {
  Button,
  DateInput,
  KeyboardAwareScrollView,
  Stack,
  TextInput,
  useAlert,
  useTheme,
} from '@guallet/luna-mobile';
import { ChevronRightIcon } from '@guallet/luna-mobile/icons';
import { revalidateLogic, useForm, useSelector } from '@tanstack/react-form';
import { useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  createTransactionFormSchema,
  getTransactionFormValues,
  toTransactionRequest,
} from '../transactionForm';
import { formatTransactionDate } from '../utils';

interface TransactionFormProps {
  /** The transaction to edit. Without it, the form adds a new one. */
  transaction?: Transaction;
  /** Called after saving, deleting or cancelling, once leaving is allowed. */
  onClose: () => void;
}

export function TransactionForm({
  transaction,
  onClose,
}: Readonly<TransactionFormProps>) {
  const { colors, spacing } = useTheme();
  const showAlert = useAlert();
  const navigation = useNavigation();
  const accountsQuery = useAccounts();
  const { accounts } = accountsQuery;
  const { categories } = useCategories();
  const { dateFormat, defaultCurrency } = useMobileUserPreferences();
  const {
    createTransactionMutation,
    updateTransactionMutation,
    deleteTransactionMutation,
  } = useTransactionMutations();
  // The form keeps what it loaded first: a later refetch must not change it.
  const [initial] = useState(() =>
    getTransactionFormValues(transaction, defaultCurrency),
  );
  const [error, setError] = useState<string | null>(null);
  const [isAccountSheetOpen, setIsAccountSheetOpen] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const form = useForm({
    defaultValues: initial,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: createTransactionFormSchema(initial) },
    listeners: { onChange: () => setError(null) },
    onSubmit: async ({ value }) => {
      Keyboard.dismiss();
      setError(null);
      const { date, ...request } = toTransactionRequest(value);
      try {
        if (transaction) {
          // Banks can send the time too, which only a new date should replace.
          const isNewDate =
            value.date.toDateString() !== initial.date.toDateString();
          await onlineOnly(() =>
            updateTransactionMutation.mutateAsync({
              id: transaction.id,
              request: isNewDate ? { ...request, date } : request,
            }),
          );
        } else {
          await onlineOnly(() =>
            createTransactionMutation.mutateAsync({ ...request, date }),
          );
        }
        setIsDone(true);
      } catch (cause) {
        setError(
          changeErrorMessage(
            cause,
            'We couldn’t save this transaction. Please try again.',
          ),
        );
      }
    },
  });
  const accountId = useSelector(form.store, ({ values }) => values.accountId);
  const isDirty = useSelector(
    form.store,
    ({ values }) => JSON.stringify(values) !== JSON.stringify(initial),
  );
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const isDeleting = deleteTransactionMutation.isPending;
  const isPending = isSubmitting || isDeleting;

  usePreventRemove(!isDone && (isDirty || isPending), ({ data }) => {
    if (isPending) return;
    showAlert({
      title: 'Discard changes?',
      message: 'Your unsaved changes will be lost.',
      actions: [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => navigation.dispatch(data.action),
        },
      ],
    });
  });

  // Only after the render that allows leaving again.
  useEffect(() => {
    if (isDone) onClose();
  }, [isDone, onClose]);

  async function remove() {
    if (!transaction) return;
    setError(null);
    try {
      await onlineOnly(() =>
        deleteTransactionMutation.mutateAsync({ id: transaction.id }),
      );
      setIsDone(true);
    } catch (cause) {
      setError(
        changeErrorMessage(
          cause,
          'We couldn’t delete this transaction. Please try again.',
        ),
      );
    }
  }

  function confirmRemove() {
    Keyboard.dismiss();
    showAlert({
      title: 'Delete transaction?',
      message:
        'It is removed from your account and reports. This cannot be undone.',
      actions: [
        { text: 'Keep transaction', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => void remove(),
        },
      ],
    });
  }

  function selectAccount(id: string | null) {
    const account = accounts.find((candidate) => candidate.id === id);
    if (!account) return;
    // A payment abroad keeps its currency, unless the new account has another.
    const previous = accounts.find(
      (candidate) => candidate.id === form.state.values.accountId,
    );
    if (previous?.currency !== account.currency) {
      form.setFieldValue('currency', account.currency);
    }
    form.setFieldValue('accountId', account.id);
  }

  const accountName =
    accounts.find((account) => account.id === accountId)?.name ??
    'Select an account';
  let pointerEvents: 'none' | 'auto' = 'auto';
  if (isPending) pointerEvents = 'none';
  let submitLabel = 'Add transaction';
  if (transaction) submitLabel = 'Save changes';
  if (isSubmitting) submitLabel = 'Saving…';
  let deleteLabel = 'Delete transaction';
  if (isDeleting) deleteLabel = 'Deleting…';

  return (
    <>
      <KeyboardAwareScrollView
        contentContainerStyle={{
          padding: spacing.md,
          paddingBottom: spacing.xl,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* What changes while it is saved would be lost. */}
        <View pointerEvents={pointerEvents}>
          <Stack gap={spacing.md}>
            <form.Field name="type">
              {(field) => (
                <View style={styles.typeRow}>
                  <TypeButton
                    label="Expense"
                    selected={field.state.value === 'expense'}
                    onPress={() => field.handleChange('expense')}
                  />
                  <TypeButton
                    label="Income"
                    selected={field.state.value === 'income'}
                    onPress={() => field.handleChange('income')}
                  />
                </View>
              )}
            </form.Field>
            <form.Field name="description">
              {(field) => (
                <TextInput
                  accessibilityHint={field.state.meta.errors[0]?.message}
                  autoCapitalize="sentences"
                  disabled={isPending}
                  error={field.state.meta.errors[0]?.message}
                  label="Description"
                  onBlur={field.handleBlur}
                  onChangeText={field.handleChange}
                  placeholder="e.g. Groceries"
                  value={field.state.value}
                />
              )}
            </form.Field>
            <form.Field name="amount">
              {(field) => (
                <TextInput
                  accessibilityHint={field.state.meta.errors[0]?.message}
                  disabled={isPending}
                  error={field.state.meta.errors[0]?.message}
                  keyboardType="decimal-pad"
                  label="Amount"
                  onBlur={field.handleBlur}
                  onChangeText={field.handleChange}
                  placeholder="0.00"
                  value={field.state.value}
                />
              )}
            </form.Field>
            <form.Field name="accountId">
              {(field) => (
                <LabelledField
                  label="Account"
                  error={field.state.meta.errors[0]?.message}
                >
                  <FieldButton
                    label="Account"
                    value={accountName}
                    onPress={() => {
                      Keyboard.dismiss();
                      setIsAccountSheetOpen(true);
                    }}
                  />
                </LabelledField>
              )}
            </form.Field>
            {accountsQuery.data && accounts.length === 0 && (
              <HintText>
                A transaction needs an account. Add one in Accounts first.
              </HintText>
            )}
            {!accountsQuery.data && !accountsQuery.isLoading && (
              <>
                <FieldError message="We couldn’t load your accounts." />
                <Button
                  variant="outline"
                  onClick={() => void accountsQuery.refetch()}
                >
                  Load accounts again
                </Button>
              </>
            )}
            <form.Field name="currency">
              {(field) => (
                <View>
                  <CurrencyInput
                    disabled={isPending}
                    onValueChanged={(currency) =>
                      field.handleChange(currency ?? '')
                    }
                    value={field.state.value}
                  />
                  <FieldError message={field.state.meta.errors[0]?.message} />
                </View>
              )}
            </form.Field>
            <form.Field name="date">
              {(field) => (
                <DateInput
                  error={field.state.meta.errors[0]?.message}
                  formatValue={(date) =>
                    formatTransactionDate(date, dateFormat)
                  }
                  label="Date"
                  maxDate={new Date()}
                  onChange={(date) => {
                    if (date) field.handleChange(date);
                  }}
                  value={field.state.value}
                />
              )}
            </form.Field>
            <form.Field name="categoryId">
              {(field) => (
                <LabelledField label="Category">
                  <CategoryPicker
                    allowClear
                    categories={categories}
                    onChange={field.handleChange}
                    placeholder="Uncategorised"
                    selectionMode="single"
                    value={field.state.value}
                  />
                </LabelledField>
              )}
            </form.Field>
            <form.Field name="notes">
              {(field) => (
                <TextInput
                  disabled={isPending}
                  label="Notes"
                  multiline
                  numberOfLines={4}
                  onBlur={field.handleBlur}
                  onChangeText={field.handleChange}
                  placeholder="Add a note"
                  style={styles.notesInput}
                  textAlignVertical="top"
                  value={field.state.value}
                />
              )}
            </form.Field>

            <FieldError message={error ?? undefined} />
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(isSaving) => (
                <Button
                  disabled={
                    isSaving || isDeleting || (Boolean(transaction) && !isDirty)
                  }
                  onClick={() => {
                    if (!form.state.isSubmitting) void form.handleSubmit();
                  }}
                >
                  {submitLabel}
                </Button>
              )}
            </form.Subscribe>
            <Button variant="outline" disabled={isPending} onClick={onClose}>
              Cancel
            </Button>
            {transaction && (
              <Button
                variant="subtle"
                disabled={isPending}
                onClick={confirmRemove}
              >
                <Text style={{ color: colors.status.error }}>
                  {deleteLabel}
                </Text>
              </Button>
            )}
          </Stack>
        </View>
      </KeyboardAwareScrollView>

      <SelectionSheet
        visible={isAccountSheetOpen}
        title="Select account"
        options={accounts.map(({ id, name }) => ({ id, label: name }))}
        selectedId={accountId || null}
        onClose={() => setIsAccountSheetOpen(false)}
        onSelect={selectAccount}
      />
    </>
  );
}

function TypeButton({
  label,
  selected,
  onPress,
}: Readonly<{ label: string; selected: boolean; onPress: () => void }>) {
  let variant: 'filled' | 'outline' = 'outline';
  if (selected) variant = 'filled';
  return (
    <Button
      variant={variant}
      selected={selected}
      onClick={onPress}
      style={styles.typeButton}
    >
      {label}
    </Button>
  );
}

function LabelledField({
  label,
  error,
  children,
}: Readonly<{ label: string; error?: string; children: ReactNode }>) {
  const { colors, spacing, typography } = useTheme();
  return (
    <View>
      <Text
        style={{
          color: colors.text.primary,
          fontSize: typography.sizes.md,
          fontWeight: '500',
          marginBottom: spacing.xs,
        }}
      >
        {label}
      </Text>
      {children}
      <FieldError message={error} />
    </View>
  );
}

function FieldError({ message }: Readonly<{ message?: string }>) {
  const { colors, typography } = useTheme();
  if (!message) return null;
  return (
    <Text
      accessibilityRole="alert"
      style={{ color: colors.status.error, fontSize: typography.sizes.sm }}
    >
      {message}
    </Text>
  );
}

function HintText({ children }: Readonly<{ children: string }>) {
  const { colors, typography } = useTheme();
  return (
    <Text
      style={{ color: colors.text.secondary, fontSize: typography.sizes.sm }}
    >
      {children}
    </Text>
  );
}

function FieldButton({
  label,
  value,
  onPress,
}: Readonly<{ label: string; value: string; onPress: () => void }>) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  return (
    <Pressable
      accessibilityLabel={`${label}: ${value}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.field,
        {
          backgroundColor: colors.surface.background.input,
          borderColor: colors.surface.border.input,
          borderRadius: borderRadius.lg,
          opacity: pressed ? 0.7 : 1,
          paddingHorizontal: spacing.md,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={{
          color: colors.text.primary,
          flex: 1,
          fontSize: typography.sizes.md,
        }}
      >
        {value}
      </Text>
      <ChevronRightIcon color={colors.text.secondary} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  typeRow: { flexDirection: 'row', gap: 8 },
  typeButton: { flex: 1 },
  field: {
    alignItems: 'center',
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 56,
  },
  notesInput: { minHeight: 112 },
});
