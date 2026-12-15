import { BaseScreen } from '@/components/Screens/BaseScreen';
import { DeleteDialogConfirmation } from '@/components/Dialogs/DeleteDialogConfirmation';
import { ApiError, InstitutionDto } from '@guallet/api-client';
import { useInstitutionMutations, useInstitutions } from '@guallet/api-react';
import { Button, Card, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InstitutionFormModal } from '../components/InstitutionFormModal';
import { InstitutionsTable } from '../components/InstitutionsTable';

type FormState =
  | { opened: false }
  | { opened: true; institution: InstitutionDto | null };

export function InstitutionsScreen() {
  const { t } = useTranslation();
  const { institutions, isLoading } = useInstitutions();
  const { deleteInstitutionMutation } = useInstitutionMutations();
  const [search, setSearch] = useState('');
  const [formState, setFormState] = useState<FormState>({ opened: false });
  const [toDelete, setToDelete] = useState<InstitutionDto | null>(null);

  const query = search.trim().toLowerCase();
  const filtered = [...institutions]
    .filter(
      (institution) =>
        !query ||
        institution.name.toLowerCase().includes(query) ||
        institution.countries.some((code) => code.toLowerCase() === query),
    )
    .sort((a, b) => {
      // List the user's own institutions before the shared directory.
      const ownership = Number(b.user_id !== null) - Number(a.user_id !== null);
      return ownership || a.name.localeCompare(b.name);
    });

  async function handleDelete() {
    const institution = toDelete;
    setToDelete(null);
    if (!institution) return;
    try {
      await deleteInstitutionMutation.mutateAsync({ id: institution.id });
      notifications.show({
        color: 'green',
        message: t('feature.institutions.delete.success', '{{name}} deleted.', {
          name: institution.name,
        }),
      });
    } catch (error) {
      const inUse = error instanceof ApiError && error.status === 409;
      notifications.show({
        color: 'red',
        title: t(
          'feature.institutions.delete.error.title',
          'Could not delete institution',
        ),
        message: inUse
          ? t(
              'feature.institutions.delete.error.inUse',
              'Move its accounts to another institution first. Edit an account to change its institution.',
            )
          : t(
              'feature.institutions.delete.error.message',
              'A network or server error occurred. Please try again.',
            ),
      });
    }
  }

  return (
    <BaseScreen
      isLoading={isLoading}
      title={t('feature.institutions.list.title', 'Institutions')}
      search={{
        value: search,
        onChange: setSearch,
        placeholder: t(
          'feature.institutions.list.searchPlaceholder',
          'Search by name or country code',
        ),
      }}
      actions={
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => setFormState({ opened: true, institution: null })}
        >
          {t('feature.institutions.list.create', 'New institution')}
        </Button>
      }
    >
      <Card withBorder radius="lg" p={0}>
        {filtered.length > 0 ? (
          <InstitutionsTable
            institutions={filtered}
            onEdit={(institution) =>
              setFormState({ opened: true, institution })
            }
            onDelete={setToDelete}
          />
        ) : (
          <Text c="dimmed" ta="center" p="lg">
            {query
              ? t(
                  'feature.institutions.list.emptySearch',
                  'No institutions match your search.',
                )
              : t(
                  'feature.institutions.list.empty',
                  'No institutions yet. Create one to group your accounts.',
                )}
          </Text>
        )}
      </Card>

      {formState.opened && (
        <InstitutionFormModal
          key={formState.institution?.id ?? 'new'}
          opened
          institution={formState.institution}
          onClose={() => setFormState({ opened: false })}
        />
      )}

      <DeleteDialogConfirmation
        isOpen={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => void handleDelete()}
        title={t(
          'feature.institutions.delete.dialog.title',
          'Delete institution',
        )}
        message={t(
          'feature.institutions.delete.dialog.message',
          'Delete {{name}}? Accounts must be moved to another institution first.',
          { name: toDelete?.name ?? '' },
        )}
      />
    </BaseScreen>
  );
}
