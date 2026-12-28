import { useAuth } from '@guallet/auth';
import { Loader, Stack, Text } from '@mantine/core';
import { Link, createLazyFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

export const Route = createLazyFileRoute('/userdeleted')({
  component: () => DeleteAccountConfirmationPage(),
});

function DeleteAccountConfirmationPage() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    logout()
      .then(() => {})
      .catch(() => {})
      .finally(() => {
        setIsLoading(false);
      });
  }, [logout]);

  if (isLoading) {
    return (
      <Stack>
        <Loader />
        <Text>{t('screens.userDeleted.loading', 'Deleting your data...')}</Text>
      </Stack>
    );
  }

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
