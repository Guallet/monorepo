import { ApiError } from '@guallet/api-client';
import { useAppLock } from '@/features/app-lock/AppLockProvider';
import { useUserMutations } from '@guallet/api-react';
import {
  Button,
  KeyboardAwareScrollView,
  Label,
  TextInput,
  Title,
  useTheme,
  useToast,
} from '@guallet/luna-mobile';
import { useForm, useSelector } from '@tanstack/react-form';
import { useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useState } from 'react';
import { AppScreen } from '@/components/layout/AppScreen';

const confirmationPhrase = 'close my account';

/** Phone keyboards often capitalise the first letter or add a final space. */
const isConfirmed = (text: string) =>
  text.trim().toLowerCase() === confirmationPhrase;

/**
 * The session expired, or an earlier try closed the account and its answer
 * never arrived. The server can't say which.
 */
const isSignedOut = (error: unknown) =>
  error instanceof ApiError && error.status === 401;

export function CloseAccountScreen() {
  const router = useRouter();
  const toast = useToast();
  const { colors, spacing } = useTheme();
  const { signOut } = useAppLock();
  const { deleteUserAccountMutation } = useUserMutations();
  const [isDeleting, setIsDeleting] = useState(false);
  usePreventRemove(isDeleting, () => {});
  const [hasRequestFailed, setHasRequestFailed] = useState(false);
  const form = useForm({
    defaultValues: { confirmation: '' },
    onSubmit: async ({ value }) => {
      if (!isConfirmed(value.confirmation)) return;
      setHasRequestFailed(false);
      setIsDeleting(true);
      try {
        await deleteUserAccountMutation.mutateAsync();
        setIsDeleting(false);
      } catch (error) {
        setIsDeleting(false);
        if (!isSignedOut(error)) {
          setHasRequestFailed(true);
          return;
        }
        toast.error('You are signed out. Sign in to check your account.');
        await signOut();
        return;
      }
      toast.success('Your account is closed');
      // The server deleted the session too. This removes it from the device,
      // which opens the welcome screen.
      await signOut();
    },
  });
  const canSubmit = useSelector(
    form.store,
    (state) => isConfirmed(state.values.confirmation) && !state.isSubmitting,
  );
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);

  let closeButtonStyle;
  if (canSubmit) closeButtonStyle = { backgroundColor: colors.status.error };

  return (
    <AppScreen headerTitle="Close account" isLoading={isSubmitting}>
      <KeyboardAwareScrollView
        contentContainerStyle={{ gap: spacing.md, padding: spacing.lg }}
      >
        <Title
          accessibilityRole="header"
          size="lg"
          style={{ color: colors.status.error }}
        >
          All your data will be permanently deleted
        </Title>
        <Label>
          This includes all accounts, transactions, budgets, and goals. There is
          no recovery option.
        </Label>
        <form.Field name="confirmation">
          {(field) => (
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              disabled={isSubmitting}
              label={`Type “${confirmationPhrase}” to continue`}
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              placeholder={confirmationPhrase}
              value={field.state.value}
            />
          )}
        </form.Field>
        {hasRequestFailed && (
          <Label accessibilityRole="alert" color={colors.status.error}>
            Your account could not be closed. Check your connection and try
            again.
          </Label>
        )}
        <Button
          disabled={!canSubmit}
          onClick={() => {
            if (!form.state.isSubmitting) void form.handleSubmit();
          }}
          style={closeButtonStyle}
        >
          Close my account
        </Button>
        <Button
          disabled={isSubmitting}
          onClick={() => router.back()}
          variant="outline"
        >
          Keep my account
        </Button>
      </KeyboardAwareScrollView>
    </AppScreen>
  );
}
