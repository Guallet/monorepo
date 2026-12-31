import type { User } from '@guallet/api-client';
import { useUser, useUserMutations } from '@guallet/api-react';
import {
  Button,
  KeyboardAwareScrollView,
  Label,
  TextInput,
  useTheme,
  useToast,
} from '@guallet/luna-mobile';
import { revalidateLogic, useForm, useSelector } from '@tanstack/react-form';
import { useRouter } from 'expo-router';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { z } from 'zod';
import { AppScreen } from '@/components/layout/AppScreen';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least 2 characters.'),
});

export function EditProfileScreen() {
  const { colors, spacing } = useTheme();
  const { user, isError, refetch } = useUser();
  const isLoading = !user && !isError;
  const hasFailed = !user && isError;

  return (
    <AppScreen headerTitle="Edit profile">
      <KeyboardAwareScrollView
        contentContainerStyle={{ gap: spacing.md, padding: spacing.lg }}
      >
        {isLoading && (
          <ActivityIndicator
            accessibilityLabel="Loading your profile"
            color={colors.accent.primary}
          />
        )}
        {hasFailed && (
          <>
            <Label>Couldn’t load your profile.</Label>
            <Button onClick={() => void refetch()} variant="outline">
              Try again
            </Button>
          </>
        )}
        {user && <ProfileForm user={user} />}
      </KeyboardAwareScrollView>
    </AppScreen>
  );
}

function ProfileForm({ user }: Readonly<{ user: User }>) {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { updateUserMutation } = useUserMutations();
  const [hasRequestFailed, setHasRequestFailed] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const form = useForm({
    defaultValues: { name: user.name ?? '' },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: profileSchema },
    listeners: { onChange: () => setHasRequestFailed(false) },
    onSubmit: async ({ value }) => {
      setHasRequestFailed(false);
      try {
        await updateUserMutation.mutateAsync(profileSchema.parse(value));
      } catch {
        setHasRequestFailed(true);
        return;
      }
      toast.success('Profile updated');
      setIsSaved(true);
    },
  });
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  // Leaving while it saves would make it go back from another screen later.
  usePreventRemove(isSubmitting && !isSaved, () => {});
  useEffect(() => {
    if (isSaved) router.back();
  }, [isSaved, router]);
  const submit = () => {
    if (!form.state.isSubmitting) void form.handleSubmit();
  };
  let submitLabel = 'Save changes';
  if (isSubmitting) submitLabel = 'Saving…';

  return (
    <>
      <form.Field name="name">
        {(field) => (
          <TextInput
            accessibilityHint={field.state.meta.errors[0]?.message}
            autoCapitalize="words"
            autoComplete="name"
            disabled={isSubmitting}
            error={field.state.meta.errors[0]?.message}
            label="Name"
            onBlur={field.handleBlur}
            onChangeText={field.handleChange}
            onSubmitEditing={submit}
            returnKeyType="done"
            textContentType="name"
            value={field.state.value}
          />
        )}
      </form.Field>
      <TextInput
        accessibilityHint="It can’t be changed in the app"
        disabled
        label="Email address"
        value={user.email}
      />
      {hasRequestFailed && (
        <Label accessibilityRole="alert" color={colors.status.error}>
          Couldn’t save your profile. Check your connection and try again.
        </Label>
      )}
      <Button disabled={isSubmitting} onClick={submit}>
        {submitLabel}
      </Button>
    </>
  );
}
