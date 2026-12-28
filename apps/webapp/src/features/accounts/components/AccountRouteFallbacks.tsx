import { LoadError } from '@/components/RouteError/LoadError';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function AccountNotFound() {
  const { t } = useTranslation();
  return <h1>{t('feature.accounts.details.notFound', 'Account not found')}</h1>;
}

export function AccountError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  return (
    <LoadError
      error={error}
      message={t('feature.accounts.details.loadError', 'Error loading account')}
    />
  );
}
