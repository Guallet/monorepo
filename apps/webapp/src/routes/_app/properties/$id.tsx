import { createFileRoute } from '@tanstack/react-router';
import { PropertyDetailsScreen } from '@/features/properties/screens/PropertyDetailsScreen';

export const Route = createFileRoute('/_app/properties/$id')({
  component: PropertyDetailsPage,
});

function PropertyDetailsPage() {
  const { id } = Route.useParams();
  return <PropertyDetailsScreen propertyId={id} />;
}
