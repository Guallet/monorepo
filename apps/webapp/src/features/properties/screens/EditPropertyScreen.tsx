import { useProperty } from '@guallet/api-react';
import { Box } from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { PropertyForm } from '../components/PropertyForm';

interface EditPropertyScreenProps {
  propertyId: string;
}

export function EditPropertyScreen({
  propertyId,
}: Readonly<EditPropertyScreenProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { property, isLoading, isRefetching, refetch } =
    useProperty(propertyId);
  const goToProperty = () =>
    navigate({ to: '/properties/$id', params: { id: propertyId } });

  if (!property) {
    return (
      <BaseScreen isLoading={isLoading}>
        <Box mih={240}>
          {!isLoading && (
            <LoadErrorAlert
              message={t(
                'feature.properties.details.error',
                "Couldn't load this property.",
              )}
              isRetrying={isRefetching}
              onRetry={() => void refetch()}
            />
          )}
        </Box>
      </BaseScreen>
    );
  }

  return (
    <PropertyForm
      key={property.id}
      property={property}
      onSaved={goToProperty}
      onCancel={goToProperty}
    />
  );
}
