import { ProviderError } from '@/features/settings/components/AiProviderRouteFallbacks';
import { AiProviderDetailsScreen } from '@/features/settings/screens/AiProviderDetailsScreen';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/settings/ai_/providers_/$id')({
  component: AiProviderDetailsPage,
  errorComponent: ProviderError,
});

function AiProviderDetailsPage() {
  const { id } = Route.useParams();

  return <AiProviderDetailsScreen connectionId={id} />;
}
