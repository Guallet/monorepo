import { LoadError } from '@/components/RouteError/LoadError';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function ProviderError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  return (
    <LoadError
      error={error}
      message={t(
        'screens.settings.ai.providers.detail.loadError',
        'Unable to load AI provider.',
      )}
    />
  );
}
