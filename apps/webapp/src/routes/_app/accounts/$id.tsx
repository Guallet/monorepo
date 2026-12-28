import { AccountNotFound } from '@/features/accounts/components/AccountNotFound';
import { AccountError } from '@/features/accounts/components/AccountError';
import { createFileRoute } from '@tanstack/react-router';

import { AccountDetailsScreen } from '@/features/accounts/screens/AccountDetailsScreen';

export const Route = createFileRoute('/_app/accounts/$id')({
  component: AccountDetailsPage,
  notFoundComponent: AccountNotFound,
  errorComponent: AccountError,
});

function AccountDetailsPage() {
  const { id } = Route.useParams();
  return <AccountDetailsScreen accountId={id} />;
}
