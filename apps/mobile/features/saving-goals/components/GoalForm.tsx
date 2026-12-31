import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import type { SavingGoalDto } from '@guallet/api-client';
import { useAccounts, useSavingGoalMutations } from '@guallet/api-react';
import { Button, useTheme } from '@guallet/luna-mobile';
import { GoalAccountsSheet } from './GoalAccountsSheet';
import { editedGoalFields, goalDeadline } from '../models/goalUpdate';
import { availableGoalAccountIds, validateGoal } from '../models/savingGoal';
import {
  formatPreferenceDate,
  parsePreferenceDate,
} from '@/utils/formatPreferenceDate';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { revalidateLogic, useForm, useStore } from '@tanstack/react-form';
import { z } from 'zod';

type Props = {
  goal?: SavingGoalDto | null;
  onSaved: (goal: SavingGoalDto) => void;
};

function submitLabel(
  isSubmitting: boolean,
  isPending: boolean,
  isEditing: boolean,
) {
  if (isSubmitting || isPending) return 'Saving goal…';
  if (isEditing) return 'Save changes';
  return 'Create goal';
}

export function GoalForm({ goal, onSaved }: Readonly<Props>) {
  const router = useRouter();
  const { colors, spacing, typography, borderRadius } = useTheme();
  const { dateFormat } = useMobileUserPreferences();
  const {
    accounts,
    isError: accountsError,
    isLoading: accountsLoading,
    refetch,
  } = useAccounts();
  const { createSavingGoalMutation, updateSavingGoalMutation } =
    useSavingGoalMutations();
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showAccounts, setShowAccounts] = useState(false);
  const [requestError, setRequestError] = useState(false);
  const pending =
    createSavingGoalMutation.isPending || updateSavingGoalMutation.isPending;
  const defaultValues = {
    name: goal?.name ?? '',
    targetAmount: goal ? String(goal.targetAmount) : '',
    description: goal?.description ?? '',
    accountIds: goal?.accounts ?? [],
    targetDate: goal?.targetDate ? parsePreferenceDate(goal.targetDate) : null,
  };
  // What the form showed before the first edit; a newer goal replaces it only
  // until then.
  const loadedValues = useRef(defaultValues);
  const form = useForm({
    defaultValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: useMemo(
        () =>
          z
            .object({
              name: z.string(),
              targetAmount: z.string(),
              description: z.string(),
              accountIds: z.array(z.string()),
              targetDate: z.date().nullable(),
            })
            .superRefine((value, context) => {
              const selected = accounts.find((account) =>
                value.accountIds.includes(account.id),
              );
              const result = validateGoal({
                name: value.name,
                targetAmount: value.targetAmount,
                accountIds: availableGoalAccountIds(value.accountIds, accounts),
                currency: selected?.currency ?? null,
                targetDate: value.targetDate,
              });
              for (const [key, message] of Object.entries(result.errors)) {
                if (!message) continue;
                const path = key === 'accountIds' ? 'accountIds' : key;
                context.addIssue({
                  code: 'custom',
                  path: [path],
                  message,
                });
              }
            }),
        [accounts],
      ),
    },
    onSubmit: async ({ value }) => {
      const validIds = availableGoalAccountIds(value.accountIds, accounts);
      const selected = accounts.find((account) =>
        validIds.includes(account.id),
      );
      const result = validateGoal({
        name: value.name,
        targetAmount: value.targetAmount,
        accountIds: validIds,
        currency: selected?.currency ?? null,
        targetDate: value.targetDate,
      });
      if (!result.valid) return;
      setRequestError(false);
      const request = {
        name: value.name.trim(),
        targetAmount: result.amount,
        currency: selected?.currency,
        accounts: validIds,
      };
      try {
        const saved = goal
          ? await updateSavingGoalMutation.mutateAsync({
              id: goal.id,
              request: {
                ...request,
                ...editedGoalFields(value, loadedValues.current),
              },
            })
          : await createSavingGoalMutation.mutateAsync({
              request: {
                ...request,
                description: value.description.trim(),
                targetDate: goalDeadline(value.targetDate) ?? undefined,
              },
            });
        onSaved(saved);
      } catch {
        setRequestError(true);
      }
    },
  });
  useLayoutEffect(() => {
    if (!form.state.isTouched) loadedValues.current = form.state.values;
  });
  const values = useStore(form.store, (state) => state.values);
  const fieldMeta = useStore(form.store, (state) => state.fieldMeta);
  const errors = {
    name: fieldMeta.name?.errors[0]?.message,
    targetAmount: fieldMeta.targetAmount?.errors[0]?.message,
    accountIds: fieldMeta.accountIds?.errors[0]?.message,
  };
  const availableAccountIds = availableGoalAccountIds(
    values.accountIds,
    accounts,
  );
  const selectedAccounts = accounts.filter((account) =>
    availableAccountIds.includes(account.id),
  );
  const currency = selectedAccounts[0]?.currency ?? goal?.currency ?? null;
  const accountSummary = selectedAccounts
    .map((account) => account.name)
    .join(', ');

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.flex}
    >
      <ScrollView
        contentContainerStyle={{
          padding: spacing.md,
          paddingBottom: spacing.xl,
          gap: spacing.md,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: spacing.xs }}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.text.primary,
              fontSize: typography.sizes.xl,
              fontWeight: '700',
            }}
          >
            {goal ? 'Edit goal' : 'Create a goal'}
          </Text>
          <Text style={{ color: colors.text.secondary }}>
            Choose what you are saving towards.
          </Text>
        </View>
        {requestError && (
          <Text
            accessibilityRole="alert"
            style={{ color: colors.status.error }}
          >
            Couldn’t save this goal. Check your connection and try again.
          </Text>
        )}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface.background.primary,
              borderColor: colors.surface.border.primary,
              borderRadius: borderRadius.lg,
              padding: spacing.md,
              gap: spacing.md,
            },
          ]}
        >
          <View>
            <Text style={[styles.label, { color: colors.text.primary }]}>
              Goal name *
            </Text>
            <TextInput
              accessibilityLabel="Goal name"
              autoCapitalize="sentences"
              onChangeText={(name) => form.setFieldValue('name', name)}
              placeholder="e.g. Emergency fund"
              placeholderTextColor={colors.text.secondary}
              style={[
                styles.input,
                {
                  color: colors.text.primary,
                  borderColor: errors.name
                    ? colors.status.error
                    : colors.surface.border.input,
                  borderRadius: borderRadius.md,
                },
              ]}
              value={values.name}
            />
            {errors.name && (
              <Text
                accessibilityRole="alert"
                style={{ color: colors.status.error }}
              >
                {errors.name}
              </Text>
            )}
          </View>
          <View>
            <Text style={[styles.label, { color: colors.text.primary }]}>
              Target amount *{currency ? ` (${currency})` : ''}
            </Text>
            <TextInput
              accessibilityLabel="Target amount"
              keyboardType="decimal-pad"
              onChangeText={(targetAmount) =>
                form.setFieldValue('targetAmount', targetAmount)
              }
              placeholder="0.00"
              placeholderTextColor={colors.text.secondary}
              style={[
                styles.input,
                {
                  color: colors.text.primary,
                  borderColor: errors.targetAmount
                    ? colors.status.error
                    : colors.surface.border.input,
                  borderRadius: borderRadius.md,
                },
              ]}
              value={values.targetAmount}
            />
            {errors.targetAmount && (
              <Text
                accessibilityRole="alert"
                style={{ color: colors.status.error }}
              >
                {errors.targetAmount}
              </Text>
            )}
          </View>
          <View>
            <Text style={[styles.label, { color: colors.text.primary }]}>
              Target date (optional)
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Select target date"
              onPress={() => setShowDatePicker(true)}
              style={[
                styles.input,
                {
                  borderColor: colors.surface.border.input,
                  borderRadius: borderRadius.md,
                  justifyContent: 'center',
                },
              ]}
            >
              <Text style={{ color: colors.text.primary }}>
                {values.targetDate
                  ? formatPreferenceDate(values.targetDate, dateFormat)
                  : 'Select a date'}
              </Text>
            </Pressable>
            {values.targetDate && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear target date"
                onPress={() => {
                  form.setFieldValue('targetDate', null);
                }}
                style={styles.clear}
              >
                <Text style={{ color: colors.accent.primary }}>Clear date</Text>
              </Pressable>
            )}
            {showDatePicker && (
              <DateTimePicker
                value={values.targetDate ?? new Date()}
                mode="date"
                display="default"
                onChange={(event, date) => {
                  setShowDatePicker(false);
                  if (event.type === 'set' && date) {
                    form.setFieldValue('targetDate', date);
                  }
                }}
              />
            )}
          </View>
          <View>
            <Text style={[styles.label, { color: colors.text.primary }]}>
              Linked accounts *
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose linked accounts"
              onPress={() => setShowAccounts(true)}
              style={[
                styles.input,
                {
                  borderColor: errors.accountIds
                    ? colors.status.error
                    : colors.surface.border.input,
                  borderRadius: borderRadius.md,
                  justifyContent: 'center',
                },
              ]}
            >
              <Text numberOfLines={1} style={{ color: colors.text.primary }}>
                {accountSummary || 'Select accounts'}
              </Text>
            </Pressable>
            <Text
              style={{
                color: colors.text.secondary,
                fontSize: typography.sizes.xs,
                marginTop: spacing.xs,
              }}
            >
              Progress follows the balance of these accounts.
            </Text>
            {errors.accountIds && (
              <Text
                accessibilityRole="alert"
                style={{ color: colors.status.error }}
              >
                {errors.accountIds}
              </Text>
            )}
            {accountsLoading && (
              <Text style={{ color: colors.text.secondary }}>
                Loading accounts…
              </Text>
            )}
            {accountsError && (
              <Button onClick={() => void refetch()} variant="outline">
                Retry loading accounts
              </Button>
            )}
            {!accountsLoading && !accountsError && accounts.length === 0 && (
              <View style={{ gap: spacing.sm }}>
                <Text style={{ color: colors.text.secondary }}>
                  Add an account before creating a goal.
                </Text>
                <Button
                  onClick={() => router.push('/accounts')}
                  variant="outline"
                >
                  View accounts
                </Button>
              </View>
            )}
          </View>
          <View>
            <Text style={[styles.label, { color: colors.text.primary }]}>
              Description (optional)
            </Text>
            <TextInput
              accessibilityLabel="Goal description"
              multiline
              onChangeText={(description) =>
                form.setFieldValue('description', description)
              }
              placeholder="Add a note"
              placeholderTextColor={colors.text.secondary}
              style={[
                styles.input,
                styles.description,
                {
                  color: colors.text.primary,
                  borderColor: colors.surface.border.input,
                  borderRadius: borderRadius.md,
                },
              ]}
              value={values.description}
            />
          </View>
        </View>
      </ScrollView>
      <View
        style={[
          styles.footer,
          {
            borderTopColor: colors.surface.border.primary,
            backgroundColor: colors.surface.background.primary,
            padding: spacing.md,
          },
        ]}
      >
        <form.Subscribe
          selector={(state) => [state.canSubmit, state.isSubmitting] as const}
        >
          {([canSubmit, isSubmitting]) => (
            <Button
              disabled={
                !canSubmit ||
                accountsLoading ||
                accountsError ||
                accounts.length === 0 ||
                isSubmitting ||
                pending
              }
              onClick={() => {
                if (!form.state.isSubmitting) void form.handleSubmit();
              }}
            >
              {submitLabel(isSubmitting, pending, Boolean(goal))}
            </Button>
          )}
        </form.Subscribe>
      </View>
      <GoalAccountsSheet
        accounts={accounts}
        selectedIds={availableAccountIds}
        visible={showAccounts}
        onDismiss={() => setShowAccounts(false)}
        onApply={(ids) => {
          form.setFieldValue('accountIds', ids);
          setShowAccounts(false);
          form.validateField('accountIds', 'change');
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderWidth: 1 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  description: { minHeight: 78, textAlignVertical: 'top' },
  clear: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
});
