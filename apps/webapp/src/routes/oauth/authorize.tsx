import { createFileRoute } from '@tanstack/react-router';
import { OAuthAuthorizeScreen } from '@/features/oauth/screens/OAuthAuthorizeScreen';

export const Route = createFileRoute('/oauth/authorize')({
  component: OAuthAuthorizeScreen,
});
