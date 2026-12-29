import { UserDetailsScreen } from '@/features/user/screens/UserDetailsScreen';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_app/user/')({
  component: UserDetailsScreen,
});
