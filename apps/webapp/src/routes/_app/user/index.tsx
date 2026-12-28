import { Text, Button, Stack, Image, Modal, Group } from '@mantine/core';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { useUser, useUserMutations } from '@guallet/api-react';

export const Route = createFileRoute('/_app/user/')({
  component: UserDetailsPage,
});

function UserDetailsPage() {
  const { t } = useTranslation();
  const { user } = useUser();
  const { deleteUserAccountMutation } = useUserMutations();
  const navigate = useNavigate();
  const [
    isDeleteAccountModalOpened,
    {
      open: openDeleteAccountConfirmation,
      close: closeDeleteAccountConfirmation,
    },
  ] = useDisclosure(false);

  const deleteAccount = async () => {
    try {
      await deleteUserAccountMutation.mutateAsync();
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
      <Modal
        centered
        opened={isDeleteAccountModalOpened}
        onClose={closeDeleteAccountConfirmation}
        title="Delete your profile"
      >
        <Stack>
          <Text size="sm">
            Are you sure you want to delete your profile? This action is
            destructive and you will have to contact support to restore your
            data.
          </Text>
          <Group justify="flex-end" grow>
            <Button
              onClick={() => {
                closeDeleteAccountConfirmation();
              }}
            >
              Cancel
            </Button>
            <Button
              color="red"
              loading={deleteUserAccountMutation.isPending}
              onClick={() => {
                void deleteAccount();
              }}
            >
              Delete my account
            </Button>
          </Group>
        </Stack>
      </Modal>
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
            openDeleteAccountConfirmation();
          }}
          color="red"
        >
          Delete account
        </Button>
      </Stack>
    </>
  );
}
