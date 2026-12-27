import { createFileRoute } from '@tanstack/react-router';
import { NewDeveloperAppScreen } from '@/features/developerApps/screens/NewDeveloperAppScreen';

export const Route = createFileRoute('/_app/settings/developer-apps_/new')({
  component: NewDeveloperAppScreen,
});
