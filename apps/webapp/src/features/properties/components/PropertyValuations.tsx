import type { PropertyDto, PropertyValuationDto } from '@guallet/api-client';
import { usePropertyMutations } from '@guallet/api-react';
import { ResponsiveModal } from '@guallet/ui-react';
import {
  ActionIcon,
  Button,
  Card,
  CardProps,
  Group,
  Stack,
  Text,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AmountLabel } from '@/components/Amount/AmountLabel';
import { DeleteDialogConfirmation } from '@/components/Dialogs/DeleteDialogConfirmation';
import { useLocale } from '@/i18n/useLocale';
import { formatDay } from '../models/propertyDays';
import { ValuationForm } from './ValuationForm';

interface PropertyValuationsProps extends CardProps {
  property: PropertyDto;
}

/** The valuations of a property, newest first, to add, correct and delete. */
export function PropertyValuations({
  property,
  ...props
}: Readonly<PropertyValuationsProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { deleteValuationMutation } = usePropertyMutations();
  const [editing, setEditing] = useState<PropertyValuationDto | 'new' | null>(
    null,
  );
  const [deleting, setDeleting] = useState<PropertyValuationDto | null>(null);

  const valuations = [...property.valuations].reverse();
  // Without a purchase price, the last valuation is the only known value.
  const canDelete = valuations.length > 1 || property.purchasePrice !== null;
  const closeForm = () => setEditing(null);

  const handleDelete = async () => {
    if (!deleting) return;
    setDeleting(null);
    try {
      await deleteValuationMutation.mutateAsync({
        id: property.id,
        date: deleting.date,
      });
      notifications.show({
        message: t(
          'feature.properties.valuations.deleted',
          'Valuation deleted.',
        ),
        color: 'green',
      });
    } catch {
      notifications.show({
        message: t(
          'feature.properties.valuations.deleteFailed',
          "Couldn't delete the valuation. Please try again.",
        ),
        color: 'red',
      });
    }
  };

  return (
    <Card p={{ base: 'md', sm: 'lg' }} {...props}>
      <ResponsiveModal
        opened={editing !== null}
        onClose={closeForm}
        size="sm"
        title={
          editing === 'new'
            ? t('feature.properties.valuations.addTitle', 'Add a valuation')
            : t('feature.properties.valuations.editTitle', 'Edit valuation')
        }
      >
        {editing && (
          <ValuationForm
            property={property}
            valuation={editing === 'new' ? undefined : editing}
            onDone={closeForm}
          />
        )}
      </ResponsiveModal>
      <DeleteDialogConfirmation
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={t(
          'feature.properties.valuations.deleteTitle',
          'Delete valuation',
        )}
        message={t(
          'feature.properties.valuations.deleteMessage',
          'Delete the valuation of {{date}}?',
          { date: deleting ? formatDay(deleting.date, locale) : '' },
        )}
      />

      <Group justify="space-between" mb="md">
        <Text fw={600}>
          {t('feature.properties.valuations.title', 'Valuations')}
        </Text>
        <Button
          size="xs"
          variant="light"
          leftSection={<IconPlus size={16} />}
          onClick={() => setEditing('new')}
        >
          {t('feature.properties.valuations.add', 'Add valuation')}
        </Button>
      </Group>
      {valuations.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t(
            'feature.properties.valuations.empty',
            'No valuations yet, so the purchase price counts as the value.',
          )}
        </Text>
      ) : (
        <Stack gap="xs">
          {valuations.map((valuation) => {
            const date = formatDay(valuation.date, locale);
            return (
              <Group key={valuation.date} wrap="nowrap" gap="xs">
                <Text size="sm" style={{ flex: 1 }}>
                  {date}
                </Text>
                <AmountLabel
                  amount={valuation.value.amount}
                  currencyCode={valuation.value.currency}
                  size="sm"
                />
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  aria-label={t(
                    'feature.properties.valuations.editLabel',
                    'Edit the valuation of {{date}}',
                    { date },
                  )}
                  onClick={() => setEditing(valuation)}
                >
                  <IconEdit size={16} />
                </ActionIcon>
                {canDelete && (
                  <ActionIcon
                    variant="subtle"
                    color="gray"
                    aria-label={t(
                      'feature.properties.valuations.deleteLabel',
                      'Delete the valuation of {{date}}',
                      { date },
                    )}
                    onClick={() => setDeleting(valuation)}
                  >
                    <IconTrash size={16} />
                  </ActionIcon>
                )}
              </Group>
            );
          })}
        </Stack>
      )}
    </Card>
  );
}
