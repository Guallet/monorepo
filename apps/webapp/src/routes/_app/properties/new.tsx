import { useUserSettings } from '@guallet/api-react';
import { Box } from '@mantine/core';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { PropertyForm } from '@/features/properties/components/PropertyForm';

export const Route = createFileRoute('/_app/properties/new')({
  component: NewPropertyPage,
});

function NewPropertyPage() {
  const navigate = useNavigate();
  const { isLoading } = useUserSettings();

  // The form starts in the default currency, which can't be changed once saved.
  if (isLoading) {
    return (
      <BaseScreen isLoading>
        <Box mih={240} />
      </BaseScreen>
    );
  }

  return (
    <PropertyForm
      onSaved={({ id }) => navigate({ to: '/properties/$id', params: { id } })}
      onCancel={() => navigate({ to: '/properties' })}
    />
  );
}
