import {
  createFileRoute,
  type ErrorComponentProps,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from '@mantine/core';
import { SubscriptionDetailsScreen } from '@/features/subscriptions/screens/SubscriptionDetailsScreen';

export const Route = createFileRoute('/_app/subscriptions/$id')({
  component: SubscriptionDetailsPage,
  notFoundComponent: SubscriptionNotFound,
  errorComponent: SubscriptionError,
});

function SubscriptionDetailsPage() {
  const { id } = Route.useParams();
  return <SubscriptionDetailsScreen subscriptionId={id} />;
}

function SubscriptionNotFound() {
  const { t } = useTranslation();
  return (
    <h1>
      {t('screens.subscriptions.details.notFound', 'Subscription not found')}
    </h1>
  );
}

function SubscriptionError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  useEffect(() => {
    console.error('Error loading subscription', error);
  }, [error]);
  return (
    <Text>
      {t(
        'screens.subscriptions.details.loadError',
        'Error loading subscription',
      )}
    </Text>
  );
}
