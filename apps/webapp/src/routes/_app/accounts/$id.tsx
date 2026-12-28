import {
  createFileRoute,
  type ErrorComponentProps,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from '@mantine/core';

import { AccountDetailsScreen } from '@/features/accounts/screens/AccountDetailsScreen';

export const Route = createFileRoute('/_app/accounts/$id')({
  component: AccountDetailsPage,
  notFoundComponent: AccountNotFound,
  errorComponent: AccountError,
});

function AccountDetailsPage() {
  const { id } = Route.useParams();
  return <AccountDetailsScreen accountId={id} />;
}

function AccountNotFound() {
  const { t } = useTranslation();
  return <h1>{t('feature.accounts.details.notFound', 'Account not found')}</h1>;
}

function AccountError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  useEffect(() => {
    console.error('Error loading account', error);
  }, [error]);
  return (
    <Text>
      {t('feature.accounts.details.loadError', 'Error loading account')}
    </Text>
  );
}
