import { LoadError } from '@/components/RouteError/LoadError';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function AgentNotFound() {
  const { t } = useTranslation();
  return <h1>{t('screens.settings.ai.agent.notFound', 'Agent not found')}</h1>;
}

export function AgentError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  return (
    <LoadError
      error={error}
      message={t('screens.settings.ai.agent.loadError', 'Error loading agent')}
    />
  );
}
