import { LoadError } from '@/components/RouteError/LoadError';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function SubscriptionNotFound() {
  const { t } = useTranslation();
  return (
    <h1>
      {t('screens.subscriptions.details.notFound', 'Subscription not found')}
    </h1>
  );
}

export function SubscriptionError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  return (
    <LoadError
      error={error}
      message={t(
        'screens.subscriptions.details.loadError',
        'Error loading subscription',
      )}
    />
  );
}
