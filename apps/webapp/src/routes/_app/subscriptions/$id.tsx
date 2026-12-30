import { SubscriptionNotFound } from '@/features/subscriptions/components/SubscriptionNotFound';
import { SubscriptionError } from '@/features/subscriptions/components/SubscriptionError';
import { createFileRoute } from '@tanstack/react-router';
import { SubscriptionDetailsScreen } from '@/features/subscriptions/screens/SubscriptionDetailsScreen';

export const Route = createFileRoute('/_app/subscriptions/$id')({
  component: SubscriptionDetailsPage,
  notFoundComponent: SubscriptionNotFound,
  errorComponent: SubscriptionError,
});

function SubscriptionDetailsPage() {
  const { id } = Route.useParams();
  return <SubscriptionDetailsScreen subscriptionId={id} />;
}
