import type { PropertyDto } from '@guallet/api-client';
import { usePropertyMutations } from '@guallet/api-react';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { DeleteDialogConfirmation } from '@/components/Dialogs/DeleteDialogConfirmation';
import { FormDangerZone } from '@/components/Forms/FormDangerZone';

interface PropertyDeleteProps {
  property: PropertyDto;
  onDeleted: () => void;
}

/** Deletes a property after asking. Its mortgage accounts stay. */
export function PropertyDelete({
  property,
  onDeleted,
}: Readonly<PropertyDeleteProps>) {
  const { t } = useTranslation();
  const [isOpen, { open, close }] = useDisclosure(false);
  const { deletePropertyMutation } = usePropertyMutations();

  const handleDelete = async () => {
    close();
    try {
      await deletePropertyMutation.mutateAsync({ id: property.id });
      notifications.show({
        message: t('feature.properties.delete.deleted', 'Property deleted.'),
        color: 'green',
      });
      onDeleted();
    } catch {
      notifications.show({
        message: t(
          'feature.properties.delete.failed',
          "Couldn't delete the property. Please try again.",
        ),
        color: 'red',
      });
    }
  };

  return (
    <>
      <DeleteDialogConfirmation
        isOpen={isOpen}
        onClose={close}
        onConfirm={handleDelete}
        title={t('feature.properties.delete.dialogTitle', 'Delete property')}
        message={t(
          'feature.properties.delete.dialogMessage',
          'Delete "{{name}}" and its valuations?',
          { name: property.name },
        )}
      />
      <FormDangerZone
        title={t('feature.properties.delete.title', 'Delete this property')}
        description={t(
          'feature.properties.delete.description',
          'Removes it with all its valuations. Linked mortgage accounts stay.',
        )}
        actionLabel={t('feature.properties.delete.action', 'Delete property')}
        onAction={open}
        loading={deletePropertyMutation.isPending}
      />
    </>
  );
}
