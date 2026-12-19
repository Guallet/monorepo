import { createFileRoute } from '@tanstack/react-router';
import { EditDeveloperAppScreen } from '@/features/developerApps/screens/EditDeveloperAppScreen';

export const Route = createFileRoute(
  '/_app/settings/developer-apps_/$clientId',
)({
  component: RouteComponent,
});

function RouteComponent() {
  const { clientId } = Route.useParams();
  return <EditDeveloperAppScreen clientId={clientId} />;
}
