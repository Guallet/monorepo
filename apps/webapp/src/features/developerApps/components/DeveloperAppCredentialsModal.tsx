import {
  Alert,
  Button,
  Group,
  Modal,
  ModalProps,
  Stack,
  Text,
} from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { CredentialValue } from './CredentialValue';

export interface DeveloperAppCredentials {
  clientId: string;
  /** Null for a public app, which has no secret. */
  clientSecret: string | null;
}

interface DeveloperAppCredentialsModalProps extends Omit<
  ModalProps,
  'opened' | 'title' | 'children'
> {
  /** The credentials to show once, or null while there are none. */
  credentials: DeveloperAppCredentials | null;
}

/** Shows a new client secret once, with the client ID, so they can be copied. */
export function DeveloperAppCredentialsModal({
  credentials,
  onClose,
  ...props
}: Readonly<DeveloperAppCredentialsModalProps>) {
  const { t } = useTranslation();

  return (
    <Modal
      size="md"
      closeOnClickOutside={false}
      {...props}
      opened={credentials !== null}
      onClose={onClose}
      title={t(
        'screens.settings.developerApps.credentials.title',
        'Your app’s credentials',
      )}
    >
      <Stack>
        {credentials?.clientSecret && (
          <Alert
            color="yellow"
            variant="light"
            icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
          >
            {t(
              'screens.settings.developerApps.credentials.warning',
              'This is the only time the client secret is shown. Store it on your server, never in a mobile or browser app. If you lose it, create a new one.',
            )}
          </Alert>
        )}
        <CredentialValue
          label={t(
            'screens.settings.developerApps.credentials.clientId',
            'Client ID',
          )}
          value={credentials?.clientId ?? ''}
        />
        {credentials?.clientSecret ? (
          <CredentialValue
            label={t(
              'screens.settings.developerApps.credentials.clientSecret',
              'Client secret',
            )}
            value={credentials.clientSecret}
          />
        ) : (
          <Text size="sm" c="dimmed">
            {t(
              'screens.settings.developerApps.credentials.noSecret',
              'Public apps have no client secret. Use PKCE when you request authorization.',
            )}
          </Text>
        )}
        <Group justify="flex-end">
          <Button onClick={onClose}>
            {t('screens.settings.developerApps.credentials.done', 'Done')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
