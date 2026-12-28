import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { ResetPasswordScreen } from '@/features/auth/screens/ResetPasswordScreen';

export const Route = createFileRoute('/login/reset-password')({
  // The API leaves the token out when the link is no longer valid.
  validateSearch: z.object({
    token: z.string().optional().catch(undefined),
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { token } = Route.useSearch();

  return <ResetPasswordScreen token={token} />;
}
