import { useTranslation } from 'react-i18next';

export function AgentNotFound() {
  const { t } = useTranslation();
  return <h1>{t('screens.settings.ai.agent.notFound', 'Agent not found')}</h1>;
}
