import { BaseScreen } from '@/components/Screens/BaseScreen';
import { SavingGoalDto } from '@guallet/api-client/src/savingGoals';
import {
  useAccounts,
  useSavingGoalMutations,
  useSavingGoals,
} from '@guallet/api-react';
import { Stack, Button, Text, Group, Modal } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SavingGoalRow } from '../components/SavingGoalRow';
import { IconPlus, IconPigMoney } from '@tabler/icons-react';
import { useDefaultCurrency } from '@/hooks/useDefaultCurrency';

export function SavingGoalsListScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const defaultCurrency = useDefaultCurrency();
  const { savingGoals, isLoading } = useSavingGoals();
  const { accounts } = useAccounts();
  const [
    deleteModalOpened,
    { open: openDeleteModal, close: closeDeleteModal },
  ] = useDisclosure(false);
  const [goalToDelete, setGoalToDelete] = useState<SavingGoalDto | null>(null);

  const handleDelete = async (goal: SavingGoalDto) => {
    setGoalToDelete(goal);
    openDeleteModal();
  };

  const { deleteSavingGoalMutation } = useSavingGoalMutations();

  const confirmDelete = async () => {
    if (!goalToDelete) return;

    deleteSavingGoalMutation.mutate(
      {
        id: goalToDelete.id,
      },
      {
        onSuccess: () => {
          notifications.show({
            title: t(
              'screens.savingGoals.list.delete.success.title',
              'Saving goal deleted',
            ),
            message: t(
              'screens.savingGoals.list.delete.success.message',
              '"{{name}}" has been deleted.',
              { name: goalToDelete.name },
            ),
            color: 'green',
          });
        },
        onError: (error) => {
          console.error('Failed to delete saving goal:', error);
          notifications.show({
            title: t('screens.savingGoals.list.delete.error.title', 'Error'),
            message: t(
              'screens.savingGoals.list.delete.error.message',
              'Failed to delete saving goal',
            ),
            color: 'red',
          });
        },
      },
    );

    closeDeleteModal();
    setGoalToDelete(null);
  };

  const handleEdit = (goal: SavingGoalDto) => {
    navigate({ to: `/saving-goals/${goal.id}/edit` });
  };

  const handleGoalClick = (goal: SavingGoalDto) => {
    navigate({ to: `/saving-goals/${goal.id}` });
  };

  return (
    <BaseScreen
      isLoading={isLoading}
      title={t('screens.savingGoals.list.title', 'Saving goals')}
      actions={
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => navigate({ to: '/saving-goals/new' })}
        >
          {t('screens.savingGoals.list.addButton', 'New saving goal')}
        </Button>
      }
    >
      <Stack gap="lg">
        {savingGoals.length === 0 ? (
          <Stack align="center" gap="lg" py="xl">
            <IconPigMoney size={48} opacity={0.5} />
            <Text size="lg" c="dimmed" ta="center">
              {t(
                'screens.savingGoals.list.emptyState.title',
                'No saving goals yet',
              )}
            </Text>
            <Text size="sm" c="dimmed" ta="center">
              {t(
                'screens.savingGoals.list.emptyState.description',
                'Create your first saving goal to start tracking your progress towards your financial targets.',
              )}
            </Text>
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={() => navigate({ to: '/saving-goals/new' })}
            >
              {t(
                'screens.savingGoals.list.emptyState.button',
                'Create your first goal',
              )}
            </Button>
          </Stack>
        ) : (
          <Stack gap="md">
            {savingGoals.map((goal) => (
              <SavingGoalRow
                key={goal.id}
                savingGoal={goal}
                currency={
                  accounts.find((account) => goal.accounts.includes(account.id))
                    ?.currency ?? defaultCurrency
                }
                onClick={() => handleGoalClick(goal)}
                onEdit={() => handleEdit(goal)}
                onDelete={() => handleDelete(goal)}
              />
            ))}
          </Stack>
        )}
      </Stack>

      <Modal
        opened={deleteModalOpened}
        onClose={closeDeleteModal}
        title={t(
          'screens.savingGoals.list.delete.confirm.title',
          'Delete saving goal',
        )}
        centered
      >
        <Stack gap="md">
          <Text>
            {t(
              'screens.savingGoals.list.delete.confirm.message',
              'Are you sure you want to delete the saving goal "{{name}}"? This action cannot be undone.',
              { name: goalToDelete?.name },
            )}
          </Text>
          <Group justify="flex-end">
            <Button variant="outline" onClick={closeDeleteModal}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button color="red" onClick={confirmDelete}>
              {t('screens.savingGoals.list.delete.confirm.button', 'Delete')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </BaseScreen>
  );
}
