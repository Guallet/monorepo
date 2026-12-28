import { LoadError } from '@/components/RouteError/LoadError';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function AccountError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  return (
    <LoadError
      error={error}
      message={t('feature.accounts.details.loadError', 'Error loading account')}
    />
  );
}
