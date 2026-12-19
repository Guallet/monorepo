import { FormScreen } from '@/components/Forms/FormScreen';
import { ApiError } from '@guallet/api-client';
import { useDeveloperAppsMutations } from '@guallet/api-react';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DeveloperAppCredentials,
  DeveloperAppCredentialsModal,
} from '../components/DeveloperAppCredentialsModal';
import { DeveloperAppFormFields } from '../components/DeveloperAppFormFields';
import {
  DeveloperAppFormValues,
  EMPTY_DEVELOPER_APP_FORM,
  MAX_DEVELOPER_APPS,
  toCreateRequest,
  validateDeveloperAppForm,
} from '../models/developerAppForm';

export function NewDeveloperAppScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { createDeveloperAppMutation } = useDeveloperAppsMutations();
  const [credentials, setCredentials] =
    useState<DeveloperAppCredentials | null>(null);

  const form = useForm<DeveloperAppFormValues>({
    initialValues: EMPTY_DEVELOPER_APP_FORM,
    validate: (values) => validateDeveloperAppForm(values, t),
  });

  const closeForm = () => void navigate({ to: '/settings/developer-apps' });
  const openApp = () => {
    if (!credentials) return;
    void navigate({
      to: '/settings/developer-apps/$clientId',
      params: { clientId: credentials.clientId },
    });
  };

  const save = async (values: DeveloperAppFormValues) => {
    try {
      const created = await createDeveloperAppMutation.mutateAsync({
        request: toCreateRequest(values),
      });
      setCredentials({
        clientId: created.clientId,
        clientSecret: created.clientSecret,
      });
    } catch (error) {
      console.error('Failed to register developer app:', error);
      const isRejected = error instanceof ApiError && error.status === 400;
      notifications.show({
        title: t('screens.settings.developerApps.error.title', 'Error'),
        message: isRejected
          ? t('screens.settings.developerApps.form.rejected', {
              max: MAX_DEVELOPER_APPS,
              defaultValue:
                'The app could not be registered. Check the redirect URIs: server apps need https, and public apps can also use http://127.0.0.1 or a custom scheme. You may also already have {{max}} apps.',
            })
          : t(
              'screens.settings.developerApps.form.error',
              'The app could not be registered. Please try again.',
            ),
        color: 'error',
      });
    }
  };

  return (
    <>
      <FormScreen
        eyebrow={t('screens.settings.developerApps.title', 'Developer apps')}
        title={t('screens.settings.developerApps.new.title', 'Register app')}
        description={t(
          'screens.settings.developerApps.new.description',
          'Your app can ask users for access to the Guallet API. Each user chooses whether to allow it.',
        )}
        onSubmit={form.onSubmit(save)}
        onClose={closeForm}
        submitLabel={t(
          'screens.settings.developerApps.new.submitButton',
          'Register app',
        )}
        isSubmitting={createDeveloperAppMutation.isPending}
      >
        <DeveloperAppFormFields form={form} canChangeType />
      </FormScreen>

      <DeveloperAppCredentialsModal
        credentials={credentials}
        onClose={openApp}
      />
    </>
  );
}
