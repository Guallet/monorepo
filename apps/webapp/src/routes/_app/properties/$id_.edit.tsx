import { createFileRoute } from '@tanstack/react-router';
import { EditPropertyScreen } from '@/features/properties/screens/EditPropertyScreen';

export const Route = createFileRoute('/_app/properties/$id_/edit')({
  component: EditPropertyPage,
});

function EditPropertyPage() {
  const { id } = Route.useParams();
  return <EditPropertyScreen propertyId={id} />;
}
