import { createFileRoute } from '@tanstack/react-router';
import { ConnectedAppsScreen } from '@/features/connectedApps/screens/ConnectedAppsScreen';

export const Route = createFileRoute('/_app/settings/connected-apps')({
  component: ConnectedAppsScreen,
});
