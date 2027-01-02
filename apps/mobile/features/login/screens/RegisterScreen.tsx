import { useAuth } from '@/auth/useAuth';
import {
  AuthIntro,
  AuthLink,
  AuthNotice,
  AuthScreen,
} from '@/features/login/components/AuthLayout';
import { GoogleButton } from '@/features/login/components/GoogleButton';
import { TermsCheckbox } from '@/features/login/components/TermsCheckbox';
import { registrationError } from '@/features/login/registration';
import { useGoogleSignIn } from '@/features/login/useGoogleSignIn';
import {
  Button,
  Divider,
  Label,
  Stack,
  TextInput,
  useTheme,
} from '@guallet/luna-mobile';
import { revalidateLogic, useForm, useSelector } from '@tanstack/react-form';
import { useRouter } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { type TextInput as NativeTextInput, View } from 'react-native';
import { z } from 'zod';

/** The same rules as the web sign-up form. */
const registrationSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter at least 2 characters.'),
    email: z.string().trim().email('Enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .max(128, 'Use at most 128 characters.'),
    confirmation: z.string(),
    hasAcceptedTerms: z
      .boolean()
      .refine((accepted) => accepted, 'Accept the terms to continue.'),
  })
  .refine((value) => value.confirmation === value.password, {
    path: ['confirmation'],
    message: 'Passwords do not match.',
  });

type RequestError = ReturnType<typeof registrationError>;

export function RegisterScreen() {
  const router = useRouter();
  const { createAccount } = useAuth();
  const { signInWithGoogle, isGoogleLoading, googleError } = useGoogleSignIn();
  const { colors, spacing } = useTheme();
  const [arePasswordsVisible, setArePasswordsVisible] = useState(false);
  const [requestError, setRequestError] = useState<RequestError | null>(null);
  const [isCreated, setIsCreated] = useState(false);
  const emailRef = useRef<ComponentRef<typeof NativeTextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof NativeTextInput>>(null);
  const confirmationRef = useRef<ComponentRef<typeof NativeTextInput>>(null);
  const form = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmation: '',
      hasAcceptedTerms: false,
    },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: registrationSchema },
    listeners: { onChange: () => setRequestError(null) },
    onSubmit: async ({ value }) => {
      const { name, email, password } = registrationSchema.parse(value);
      setRequestError(null);
      const result = await createAccount({ name, email, password });
      if (result.success) {
        setIsCreated(true);
        return;
      }
      setRequestError(registrationError(result.error?.code));
    },
  });
  const email = useSelector(form.store, (state) => state.values.email);
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const isBusy = isSubmitting || isGoogleLoading;
  const submit = () => {
    if (!isGoogleLoading && !form.state.isSubmitting) void form.handleSubmit();
  };
  const openSignIn = () =>
    router.replace({
      pathname: '/login/password',
      params: { email: email.trim() },
    });

  // Signing up also signs in, and AuthNavigator then opens the dashboard. This
  // stays on screen only when the new session couldn't be read.
  if (isCreated) {
    return (
      <AuthScreen headerTitle="Account created">
        <AuthIntro
          align="center"
          description="Your account is ready."
          icon="checkmark-circle-outline"
          title="Welcome to Guallet"
        />
        <Button onClick={openSignIn}>Continue to sign in</Button>
      </AuthScreen>
    );
  }

  let visibilityLabel = 'Show passwords';
  if (arePasswordsVisible) visibilityLabel = 'Hide passwords';

  return (
    <AuthScreen headerTitle="Create account" isLoading={isBusy}>
      <AuthIntro
        description="Free forever. No card required."
        title="Create your account"
      />

      <View style={{ gap: spacing.sm }}>
        <GoogleButton disabled={isBusy} onPress={signInWithGoogle} />
        <Label center color={colors.text.secondary} size="xs">
          By continuing with Google, you agree to Guallet&apos;s Terms of
          Service and Privacy Policy.
        </Label>
        {googleError && <AuthNotice tone="error">{googleError}</AuthNotice>}
      </View>
      <Divider label="or" />

      <Stack gap={spacing.xs}>
        <form.Field name="name">
          {(field) => (
            <TextInput
              accessibilityHint={field.state.meta.errors[0]?.message}
              autoCapitalize="words"
              autoComplete="name"
              disabled={isBusy}
              error={field.state.meta.errors[0]?.message}
              label="Full name"
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              onSubmitEditing={() => emailRef.current?.focus()}
              returnKeyType="next"
              submitBehavior="submit"
              textContentType="name"
              value={field.state.value}
            />
          )}
        </form.Field>
        <form.Field name="email">
          {(field) => (
            <TextInput
              ref={emailRef}
              accessibilityHint={field.state.meta.errors[0]?.message}
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              disabled={isBusy}
              error={field.state.meta.errors[0]?.message}
              keyboardType="email-address"
              label="Email address"
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              placeholder="you@example.com"
              onSubmitEditing={() => passwordRef.current?.focus()}
              returnKeyType="next"
              submitBehavior="submit"
              textContentType="emailAddress"
              value={field.state.value}
            />
          )}
        </form.Field>
        <form.Field name="password">
          {(field) => (
            <TextInput
              ref={passwordRef}
              accessibilityHint={field.state.meta.errors[0]?.message}
              autoCapitalize="none"
              autoComplete="new-password"
              autoCorrect={false}
              disabled={isBusy}
              error={field.state.meta.errors[0]?.message}
              label="Password"
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              placeholder="At least 8 characters"
              onSubmitEditing={() => confirmationRef.current?.focus()}
              returnKeyType="next"
              submitBehavior="submit"
              secureTextEntry={!arePasswordsVisible}
              textContentType="newPassword"
              value={field.state.value}
            />
          )}
        </form.Field>
        <form.Field name="confirmation">
          {(field) => (
            <TextInput
              ref={confirmationRef}
              accessibilityHint={field.state.meta.errors[0]?.message}
              autoCapitalize="none"
              autoComplete="new-password"
              autoCorrect={false}
              disabled={isBusy}
              error={field.state.meta.errors[0]?.message}
              label="Confirm password"
              onBlur={field.handleBlur}
              onChangeText={field.handleChange}
              onSubmitEditing={submit}
              placeholder="Enter it again"
              returnKeyType="done"
              secureTextEntry={!arePasswordsVisible}
              textContentType="newPassword"
              value={field.state.value}
            />
          )}
        </form.Field>
        <AuthLink onPress={() => setArePasswordsVisible((visible) => !visible)}>
          {visibilityLabel}
        </AuthLink>
        <form.Field name="hasAcceptedTerms">
          {(field) => (
            <TermsCheckbox
              checked={field.state.value}
              disabled={isBusy}
              error={field.state.meta.errors[0]?.message}
              onChange={field.handleChange}
            />
          )}
        </form.Field>
      </Stack>

      {/* By the button: at the top it would be out of view on a small phone. */}
      {requestError && (
        <AuthNotice tone="error">{requestError.message}</AuthNotice>
      )}
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isCreating) => {
          let submitLabel = 'Create account';
          if (isCreating) submitLabel = 'Creating account…';
          return (
            <Button disabled={isCreating || isGoogleLoading} onClick={submit}>
              {submitLabel}
            </Button>
          );
        }}
      </form.Subscribe>
      {requestError?.hasAccount && (
        <Button onClick={openSignIn} variant="outline">
          Sign in with this email
        </Button>
      )}

      <AuthLink disabled={isBusy} onPress={openSignIn}>
        Already have an account? Sign in
      </AuthLink>
    </AuthScreen>
  );
}
