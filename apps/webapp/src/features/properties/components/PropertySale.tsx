import type { PropertyDto } from '@guallet/api-client';
import { usePropertyMutations } from '@guallet/api-react';
import { ResponsiveModal } from '@guallet/ui-react';
import { Button, Card, CardProps, Group, Stack, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { SaleForm } from './SaleForm';

interface PropertySaleProps extends CardProps {
  property: PropertyDto;
}

/** Marks a property as sold, or takes the sale back. */
export function PropertySale({
  property,
  ...props
}: Readonly<PropertySaleProps>) {
  const { t } = useTranslation();
  const [isFormOpen, { open, close }] = useDisclosure(false);
  const { updatePropertyMutation } = usePropertyMutations();
  const isSold = property.saleDate !== null;

  const undoSale = async () => {
    try {
      await updatePropertyMutation.mutateAsync({
        id: property.id,
        request: { saleDate: null, salePrice: null },
      });
      notifications.show({
        message: t(
          'feature.properties.sale.undone',
          'The property is yours again.',
        ),
        color: 'green',
      });
    } catch {
      notifications.show({
        message: t(
          'feature.properties.sale.undoFailed',
          "Couldn't undo the sale. Please try again.",
        ),
        color: 'red',
      });
    }
  };

  return (
    <Card p={{ base: 'md', sm: 'lg' }} {...props}>
      <ResponsiveModal
        opened={isFormOpen}
        onClose={close}
        size="sm"
        title={t('feature.properties.sale.formTitle', 'Mark as sold')}
      >
        {isFormOpen && <SaleForm property={property} onDone={close} />}
      </ResponsiveModal>
      <Group justify="space-between" gap="md">
        <Stack gap={2} style={{ flex: '1 1 240px' }}>
          <Text fw={600} size="sm">
            {isSold
              ? t('feature.properties.sale.soldTitle', 'You sold this property')
              : t('feature.properties.sale.title', 'Sold this property?')}
          </Text>
          <Text size="xs" c="dimmed">
            {isSold
              ? t(
                  'feature.properties.sale.soldDescription',
                  'It no longer counts towards your net worth. Undo the sale if it was a mistake.',
                )
              : t(
                  'feature.properties.sale.description',
                  'It leaves your net worth and keeps its history and final gain.',
                )}
          </Text>
        </Stack>
        <Button
          variant="default"
          onClick={isSold ? undoSale : open}
          loading={isSold && updatePropertyMutation.isPending}
        >
          {isSold
            ? t('feature.properties.sale.undo', 'Undo sale')
            : t('feature.properties.sale.action', 'Mark as sold')}
        </Button>
      </Group>
    </Card>
  );
}
