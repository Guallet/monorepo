import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { PropertyForm } from '@/features/properties/components/PropertyForm';

export const Route = createFileRoute('/_app/properties/new')({
  component: NewPropertyPage,
});

function NewPropertyPage() {
  const navigate = useNavigate();

  return (
    <PropertyForm
      onSaved={({ id }) => navigate({ to: '/properties/$id', params: { id } })}
      onCancel={() => navigate({ to: '/properties' })}
    />
  );
}
