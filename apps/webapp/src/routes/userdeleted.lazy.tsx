import { useAuth } from '@guallet/auth';
import { Stack, Text } from '@mantine/core';
import { Link, createLazyFileRoute } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export const Route = createLazyFileRoute('/userdeleted')({
  component: () => DeleteAccountConfirmationPage(),
});

function DeleteAccountConfirmationPage() {
  const { t } = useTranslation();
  const { logout } = useAuth();

  useEffect(() => {
    void logout().catch(() => {});
  }, [logout]);

  return (
    <Stack>
      <Text>
        {t(
          'screens.userDeleted.message',
          'Your account and all your data have been deleted',
        )}
      </Text>
      <Link to="/">{t('screens.userDeleted.homeLink', 'Go to home page')}</Link>
    </Stack>
  );
}
