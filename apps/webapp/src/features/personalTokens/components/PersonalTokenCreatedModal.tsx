import {
  Alert,
  Button,
  Code,
  CopyButton,
  Group,
  Modal,
  ModalProps,
  Stack,
  Text,
} from '@mantine/core';
import { IconAlertTriangle, IconCheck, IconCopy } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface PersonalTokenCreatedModalProps extends Omit<
  ModalProps,
  'opened' | 'title' | 'children'
> {
  /** The new token, or null while there is none to show. */
  token: string | null;
}

/** Shows a new token once, so the user can copy it. */
export function PersonalTokenCreatedModal({
  token,
  onClose,
  ...props
}: Readonly<PersonalTokenCreatedModalProps>) {
  const { t } = useTranslation();

  return (
    <Modal
      size="md"
      closeOnClickOutside={false}
      closeOnEscape={false}
      {...props}
      opened={token !== null}
      onClose={onClose}
      title={t(
        'screens.settings.personalTokens.created.title',
        'Copy your token',
      )}
    >
      <Stack>
        <Alert
          color="yellow"
          variant="light"
          icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
        >
          {t(
            'screens.settings.personalTokens.created.warning',
            'This is the only time the token is shown. Store it somewhere safe, such as a password manager. Anyone with it can use your data within its scopes.',
          )}
        </Alert>
        <Code block style={{ wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
          {token}
        </Code>
        <Text size="xs" c="dimmed">
          {t(
            'screens.settings.personalTokens.created.usage',
            'Send it in the Authorization header: Bearer <token>.',
          )}
        </Text>
        <Group justify="flex-end">
          <CopyButton value={token ?? ''}>
            {({ copied, copy }) => (
              <Button
                variant="outline"
                leftSection={
                  copied ? (
                    <IconCheck size={16} strokeWidth={1.5} />
                  ) : (
                    <IconCopy size={16} strokeWidth={1.5} />
                  )
                }
                onClick={copy}
              >
                {copied
                  ? t(
                      'screens.settings.personalTokens.created.copied',
                      'Copied',
                    )
                  : t(
                      'screens.settings.personalTokens.created.copy',
                      'Copy token',
                    )}
              </Button>
            )}
          </CopyButton>
          <Button onClick={onClose}>
            {t('screens.settings.personalTokens.created.done', 'Done')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
