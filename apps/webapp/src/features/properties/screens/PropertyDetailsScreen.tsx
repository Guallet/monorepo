import { useProperty } from '@guallet/api-react';
import { Badge, Box, Button, Stack } from '@mantine/core';
import { IconEdit } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { PropertyDelete } from '../components/PropertyDelete';
import { PropertyDetails } from '../components/PropertyDetails';
import { PropertyFigures } from '../components/PropertyFigures';
import { PropertyMortgages } from '../components/PropertyMortgages';
import { PropertySale } from '../components/PropertySale';
import { PropertyValuations } from '../components/PropertyValuations';
import { PropertyValueChart } from '../components/PropertyValueChart';

interface PropertyDetailsScreenProps {
  propertyId: string;
}

export function PropertyDetailsScreen({
  propertyId,
}: Readonly<PropertyDetailsScreenProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { property, isLoading, isRefetching, refetch } =
    useProperty(propertyId);

  if (!property) {
    return (
      <BaseScreen
        isLoading={isLoading}
        title={t('feature.properties.details.screenTitle', 'Property')}
      >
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
    <BaseScreen
      title={property.name}
      description={property.address}
      actions={
        <>
          {property.saleDate && (
            <Badge color="gray" size="lg">
              {t('feature.properties.details.sold', 'Sold')}
            </Badge>
          )}
          <Button
            leftSection={<IconEdit size={16} />}
            onClick={() =>
              navigate({
                to: '/properties/$id/edit',
                params: { id: property.id },
              })
            }
          >
            {t('feature.properties.details.edit', 'Edit')}
          </Button>
        </>
      }
    >
      <Stack maw={800} mx="auto" gap="lg">
        <PropertyFigures property={property} />
        <PropertyValueChart property={property} />
        <PropertyValuations property={property} />
        <PropertyMortgages property={property} />
        <PropertyDetails property={property} />
        <PropertySale property={property} />
        <PropertyDelete
          property={property}
          onDeleted={() => navigate({ to: '/properties' })}
        />
      </Stack>
    </BaseScreen>
  );
}
