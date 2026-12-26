import { FormScreen } from '@/components/Forms/FormScreen';
import { FormDangerZone } from '@/components/Forms/FormDangerZone';
import { LoadErrorAlert } from '@/components/LoadErrorAlert/LoadErrorAlert';
import { FormSection } from '@/components/Forms/FormSection';
import { DeleteDialogConfirmation } from '@/components/Dialogs/DeleteDialogConfirmation';
import { ApiError } from '@guallet/api-client';
import { useDeveloperApp, useDeveloperAppsMutations } from '@guallet/api-react';
import { Button, Group, Text } from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { IconRefresh } from '@tabler/icons-react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CredentialValue } from '../components/CredentialValue';
import {
  DeveloperAppCredentials,
  DeveloperAppCredentialsModal,
} from '../components/DeveloperAppCredentialsModal';
import { DeveloperAppFormFields } from '../components/DeveloperAppFormFields';
import {
  DeveloperAppFormValues,
  EMPTY_DEVELOPER_APP_FORM,
  toFormValues,
  toUpdateRequest,
  validateDeveloperAppForm,
} from '../models/developerAppForm';

interface EditDeveloperAppScreenProps {
  clientId: string;
}

export function EditDeveloperAppScreen({
  clientId,
}: Readonly<EditDeveloperAppScreenProps>) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { developerApp, isLoading, isError, error, isFetching, refetch } =
    useDeveloperApp(clientId);
  const isNotFound = error instanceof ApiError && error.status === 404;
  const {
    updateDeveloperAppMutation,
    rotateDeveloperAppSecretMutation,
    deleteDeveloperAppMutation,
  } = useDeveloperAppsMutations();
  const [credentials, setCredentials] =
    useState<DeveloperAppCredentials | null>(null);
  const [confirm, setConfirm] = useState<'rotate' | 'delete' | null>(null);

  const form = useForm<DeveloperAppFormValues>({
    initialValues: EMPTY_DEVELOPER_APP_FORM,
    validate: (values) => validateDeveloperAppForm(values, t),
  });

  // Copy the app into the form when it loads, and again when it changes on the
  // server (a new secret also changes `updatedAt`), but never over edits the
  // user has not saved yet.
  const loaded = useRef<{ clientId: string; updatedAt: string } | null>(null);
  useEffect(() => {
    if (!developerApp) return;
    const isOtherApp = loaded.current?.clientId !== developerApp.clientId;
    const isNewer = loaded.current?.updatedAt !== developerApp.updatedAt;
    if (isOtherApp || (isNewer && !form.isDirty())) {
      loaded.current = developerApp;
      const values = toFormValues(developerApp);
      form.setValues(values);
      form.resetDirty(values);
    }
  }, [developerApp, form]);

  const closeForm = () => void navigate({ to: '/settings/developer-apps' });

  const showError = (message: string) =>
    notifications.show({
      title: t('screens.settings.developerApps.error.title', 'Error'),
      message,
      color: 'error',
    });

  const save = async (values: DeveloperAppFormValues) => {
    if (!developerApp) return;
    try {
      await updateDeveloperAppMutation.mutateAsync({
        clientId,
        request: toUpdateRequest(values, developerApp),
      });
      notifications.show({
        message: t('screens.settings.developerApps.edit.saved', 'App saved.'),
        color: 'success',
      });
      closeForm();
    } catch (error) {
      console.error('Failed to update developer app:', error);
      const reason =
        error instanceof ApiError && error.status === 400
          ? await error.readDetail()
          : undefined;
      showError(
        reason
          ? t('screens.settings.developerApps.edit.rejected', {
              reason,
              defaultValue: 'The app could not be saved: {{reason}}',
            })
          : t(
              'screens.settings.developerApps.edit.error',
              'The app could not be saved. Please try again.',
            ),
      );
    }
  };

  const rotateSecret = async () => {
    setConfirm(null);
    try {
      const { clientSecret } =
        await rotateDeveloperAppSecretMutation.mutateAsync({ clientId });
      setCredentials({ clientId, clientSecret });
    } catch (error) {
      console.error('Failed to rotate client secret:', error);
      showError(
        t(
          'screens.settings.developerApps.rotate.error',
          'A new secret could not be created. Please try again.',
        ),
      );
    }
  };

  const deleteApp = async () => {
    setConfirm(null);
    try {
      await deleteDeveloperAppMutation.mutateAsync({ clientId });
      notifications.show({
        message: t(
          'screens.settings.developerApps.delete.success',
          'App deleted.',
        ),
        color: 'success',
      });
      closeForm();
    } catch (error) {
      console.error('Failed to delete developer app:', error);
      showError(
        t(
          'screens.settings.developerApps.delete.error',
          'The app could not be deleted. Please try again.',
        ),
      );
    }
  };

  const name = developerApp?.name ?? '';

  return (
    <>
      <FormScreen
        eyebrow={t('screens.settings.developerApps.title', 'Developer apps')}
        title={
          name ||
          t('screens.settings.developerApps.edit.title', 'Developer app')
        }
        description={
          isNotFound
            ? t(
                'screens.settings.developerApps.edit.notFound',
                'This app does not exist or is not yours.',
              )
            : undefined
        }
        onSubmit={form.onSubmit(save)}
        onClose={closeForm}
        submitLabel={t('screens.settings.developerApps.edit.submit', 'Save')}
        isSubmitting={updateDeveloperAppMutation.isPending}
        isSubmitDisabled={!developerApp}
        isLoading={
          isLoading ||
          rotateDeveloperAppSecretMutation.isPending ||
          deleteDeveloperAppMutation.isPending
        }
      >
        {isError && !isNotFound && (
          <LoadErrorAlert
            message={t(
              'screens.settings.developerApps.edit.loadError',
              'This app could not be loaded.',
            )}
            isRetrying={isFetching}
            onRetry={() => void refetch()}
          />
        )}
        {developerApp && (
          <DeveloperAppFormFields
            form={form}
            canChangeType={false}
            header={
              <FormSection
                title={t(
                  'screens.settings.developerApps.edit.credentialsTitle',
                  'Credentials',
                )}
              >
                <CredentialValue
                  label={t(
                    'screens.settings.developerApps.credentials.clientId',
                    'Client ID',
                  )}
                  value={developerApp.clientId}
                />
                {developerApp.type === 'confidential' && (
                  <Group justify="space-between" mt="md" wrap="wrap">
                    <Text size="sm" c="dimmed" style={{ flex: 1, minWidth: 0 }}>
                      {t(
                        'screens.settings.developerApps.edit.secretHint',
                        'The client secret is only shown when it is created.',
                      )}
                    </Text>
                    <Button
                      variant="default"
                      leftSection={<IconRefresh size={16} strokeWidth={1.5} />}
                      onClick={() => setConfirm('rotate')}
                    >
                      {t(
                        'screens.settings.developerApps.rotate.button',
                        'New client secret',
                      )}
                    </Button>
                  </Group>
                )}
              </FormSection>
            }
          />
        )}
        {developerApp && (
          <FormDangerZone
            title={t(
              'screens.settings.developerApps.delete.title',
              'Delete app',
            )}
            description={t(
              'screens.settings.developerApps.delete.description',
              'Everyone who connected the app is disconnected straight away.',
            )}
            actionLabel={t(
              'screens.settings.developerApps.delete.button',
              'Delete app',
            )}
            onAction={() => setConfirm('delete')}
          />
        )}
      </FormScreen>

      <DeleteDialogConfirmation
        isOpen={confirm === 'rotate'}
        onClose={() => setConfirm(null)}
        onConfirm={() => void rotateSecret()}
        title={t(
          'screens.settings.developerApps.rotate.title',
          'Create a new client secret?',
        )}
        message={t(
          'screens.settings.developerApps.rotate.message',
          'The current secret stops working straight away. Update your server with the new one. Users stay connected.',
        )}
        deleteLabel={t(
          'screens.settings.developerApps.rotate.confirm',
          'Create new secret',
        )}
      />
      <DeleteDialogConfirmation
        isOpen={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        onConfirm={() => void deleteApp()}
        title={t('screens.settings.developerApps.delete.title', 'Delete app')}
        message={t('screens.settings.developerApps.delete.message', {
          name,
          defaultValue:
            'Delete "{{name}}"? Everyone who connected it loses access straight away. This cannot be undone.',
        })}
      />
      <DeveloperAppCredentialsModal
        credentials={credentials}
        onClose={() => setCredentials(null)}
      />
    </>
  );
}
