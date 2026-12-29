import { createFileRoute } from '@tanstack/react-router';
import { PersonalTokensScreen } from '@/features/personalTokens/screens/PersonalTokensScreen';

export const Route = createFileRoute('/_app/settings/api-tokens')({
  component: PersonalTokensScreen,
});
