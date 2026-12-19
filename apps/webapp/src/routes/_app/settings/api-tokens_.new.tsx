import { createFileRoute } from '@tanstack/react-router';
import { NewPersonalTokenScreen } from '@/features/personalTokens/screens/NewPersonalTokenScreen';

export const Route = createFileRoute('/_app/settings/api-tokens_/new')({
  component: NewPersonalTokenScreen,
});
