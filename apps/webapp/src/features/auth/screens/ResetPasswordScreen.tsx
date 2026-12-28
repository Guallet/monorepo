import { Alert, Button, PasswordInput, Stack, Text } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useAuth } from '@guallet/auth';
import { IconAlertCircle } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { AuthLayout } from '../components/AuthLayout';
import { AuthMessage } from '../components/AuthMessage';

interface ResetPasswordScreenProps {
  /** From the emailed link. Missing when the link is no longer valid. */
  token?: string;
}

export function ResetPasswordScreen({
  token,
}: Readonly<ResetPasswordScreenProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { confirmPasswordReset } = useAuth();
  const [hasError, setHasError] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  const formSchema = z
    .object({
      password: z
        .string()
        .min(
          8,
          t(
            'screens.resetPassword.form.password.error',
            'Use at least 8 characters',
          ),
        ),
      confirmPassword: z.string(),
    })
    .refine((data) => data.password === data.confirmPassword, {
      path: ['confirmPassword'],
      message: t(
        'screens.resetPassword.form.confirmPassword.error',
        'Passwords don’t match',
      ),
    });

  const form = useForm({
    initialValues: { password: '', confirmPassword: '' },
    validate: zod4Resolver(formSchema),
  });

  if (isComplete) {
    return (
      <AuthLayout>
        <AuthMessage
          title={t('screens.resetPassword.success.title', 'Password changed')}
          description={t(
            'screens.resetPassword.success.description',
            'You can now sign in with your new password.',
          )}
        />
        <Button
          fullWidth
          onClick={() =>
            navigate({ to: '/login', search: { redirect: '/dashboard' } })
          }
        >
          {t('screens.resetPassword.success.button', 'Sign in')}
        </Button>
      </AuthLayout>
    );
  }

  if (!token) {
    return (
      <AuthLayout>
        <AuthMessage
          title={t(
            'screens.resetPassword.invalidLink.title',
            'This link doesn’t work',
          )}
          description={t(
            'screens.resetPassword.invalidLink.description',
            'It may have expired or already been used. Request a new one to change your password.',
          )}
        />
        <Button
          fullWidth
          onClick={() => navigate({ to: '/login/forgot-password' })}
        >
          {t('screens.resetPassword.invalidLink.button', 'Request a new link')}
        </Button>
      </AuthLayout>
    );
  }

  const handleSubmit = async ({ password }: typeof form.values) => {
    setHasError(false);
    const { success } = await confirmPasswordReset(password, token);
    setIsComplete(success);
    setHasError(!success);
  };

  return (
    <AuthLayout>
      <AuthMessage
        title={t('screens.resetPassword.title', 'Choose a new password')}
        description={t(
          'screens.resetPassword.description',
          'Use at least 8 characters. You’ll use it the next time you sign in.',
        )}
      />

      {hasError && (
        <Alert
          icon={<IconAlertCircle size={16} />}
          title={t('screens.resetPassword.error.title', 'Error')}
          color="red"
          mb="md"
        >
          <Text size="sm">
            {t(
              'screens.resetPassword.error.message',
              'We couldn’t change your password. The link may have expired. Request a new one and try again.',
            )}
          </Text>
          <Button
            variant="subtle"
            size="xs"
            px={0}
            onClick={() => navigate({ to: '/login/forgot-password' })}
          >
            {t(
              'screens.resetPassword.invalidLink.button',
              'Request a new link',
            )}
          </Button>
        </Alert>
      )}

      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack gap="sm">
          <PasswordInput
            {...form.getInputProps('password')}
            label={t(
              'screens.resetPassword.form.password.label',
              'New password',
            )}
            autoComplete="new-password"
            autoFocus
          />
          <PasswordInput
            {...form.getInputProps('confirmPassword')}
            label={t(
              'screens.resetPassword.form.confirmPassword.label',
              'Confirm new password',
            )}
            autoComplete="new-password"
          />
          <Button fullWidth type="submit" loading={form.submitting}>
            {t('screens.resetPassword.form.submitButton', 'Change password')}
          </Button>
        </Stack>
      </form>
    </AuthLayout>
  );
}
