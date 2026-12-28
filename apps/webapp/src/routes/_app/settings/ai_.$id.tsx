import { AiAgentDetailsScreen } from '@/features/settings/screens/AiAgentDetailsScreen';
import {
  createFileRoute,
  type ErrorComponentProps,
} from '@tanstack/react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from '@mantine/core';

export const Route = createFileRoute('/_app/settings/ai_/$id')({
  component: AiAgentDetailsPage,
  notFoundComponent: AgentNotFound,
  errorComponent: AgentError,
});

function AiAgentDetailsPage() {
  const { id } = Route.useParams();
  return <AiAgentDetailsScreen agentId={id} />;
}

function AgentNotFound() {
  const { t } = useTranslation();
  return <h1>{t('screens.settings.ai.agent.notFound', 'Agent not found')}</h1>;
}

function AgentError({ error }: Readonly<ErrorComponentProps>) {
  const { t } = useTranslation();
  useEffect(() => {
    console.error('Error loading agent', error);
  }, [error]);
  return (
    <Text>
      {t('screens.settings.ai.agent.loadError', 'Error loading agent')}
    </Text>
  );
}
