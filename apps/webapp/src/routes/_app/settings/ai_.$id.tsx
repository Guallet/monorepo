import {
  AgentNotFound,
  AgentError,
} from '@/features/settings/components/AiAgentRouteFallbacks';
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
