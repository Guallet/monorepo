import { useTranslation } from 'react-i18next';

export function SubscriptionNotFound() {
  const { t } = useTranslation();
  return (
    <h1>
      {t('screens.subscriptions.details.notFound', 'Subscription not found')}
    </h1>
  );
}
