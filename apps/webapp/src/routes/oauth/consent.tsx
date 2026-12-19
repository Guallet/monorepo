import { createFileRoute } from '@tanstack/react-router';
import { OAuthConsentScreen } from '@/features/oauth/screens/OAuthConsentScreen';

export const Route = createFileRoute('/oauth/consent')({
  component: OAuthConsentScreen,
});
