import { AgentNotFound } from '@/features/settings/components/AgentNotFound';
import { AgentError } from '@/features/settings/components/AgentError';
import { AiAgentDetailsScreen } from '@/features/settings/screens/AiAgentDetailsScreen';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/settings/ai_/$id')({
  component: AiAgentDetailsPage,
  notFoundComponent: AgentNotFound,
  errorComponent: AgentError,
});

function AiAgentDetailsPage() {
  const { id } = Route.useParams();
  return <AiAgentDetailsScreen agentId={id} />;
}
