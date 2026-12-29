import { createFileRoute } from '@tanstack/react-router';
import { DeveloperAppsScreen } from '@/features/developerApps/screens/DeveloperAppsScreen';

export const Route = createFileRoute('/_app/settings/developer-apps')({
  component: DeveloperAppsScreen,
});
