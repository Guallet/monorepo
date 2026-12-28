import { Text, Button, Stack, Image } from '@mantine/core';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { useUser, useUserMutations } from '@guallet/api-react';
import { CloseAccountModal } from '@/features/settings/components/CloseAccountModal';

export const Route = createFileRoute('/_app/user/')({
  component: UserDetailsPage,
});

function UserDetailsPage() {
  const { t } = useTranslation();
  const { user } = useUser();
  const { deleteUserAccountMutation } = useUserMutations();
  const navigate = useNavigate();
  const [isCloseAccountModalOpen, closeAccountModal] = useDisclosure(false);

  const closeAccount = async () => {
    try {
      await deleteUserAccountMutation.mutateAsync();
      closeAccountModal.close();
      await navigate({ to: '/userdeleted', replace: true });
    } catch {
      notifications.show({
        title: t(
          'screens.settings.closeAccountModal.error.title',
          'Account could not be closed',
        ),
        message: t(
          'screens.settings.closeAccountModal.error.message',
          'Please try again in a moment.',
        ),
        color: 'red',
      });
    }
  };

  return (
    <>
      <CloseAccountModal
        opened={isCloseAccountModalOpen}
        isLoading={deleteUserAccountMutation.isPending}
        onClose={closeAccountModal.close}
        onConfirm={() => {
          void closeAccount();
        }}
      />
      <Stack>
        <Stack align="center">
          <Image
            src={user?.profile_src}
            alt={user?.name}
            w={200}
            h="auto"
            fit="contain"
            // radius={100}
            fallbackSrc={`https://dummyimage.com/200x200/8c8c8c/fff.png&text=${user?.name}`}
            style={{
              borderRadius: '50%',
            }}
          />
          <Text>{user?.name}</Text>
          <Text>{user?.email}</Text>
        </Stack>
        <Button
          onClick={() => {
            navigate({ to: '/user/edit' });
          }}
        >
          Edit Profile
        </Button>
        <Button
          onClick={() => {
            closeAccountModal.open();
          }}
          color="red"
        >
          {t(
            'screens.settings.danger.closeAccountButton.label',
            'Close account',
          )}
        </Button>
      </Stack>
    </>
  );
}
