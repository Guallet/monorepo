import {
  Button,
  Code,
  CopyButton,
  Group,
  Stack,
  StackProps,
  Text,
} from '@mantine/core';
import { IconCheck, IconCopy } from '@tabler/icons-react';
import { useTheme } from '@guallet/ui-react';
import { useTranslation } from 'react-i18next';

interface CredentialValueProps extends StackProps {
  label: string;
  value: string;
}

/** A credential in a code block, with a copy button. */
export function CredentialValue({
  label,
  value,
  ...props
}: Readonly<CredentialValueProps>) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  return (
    <Stack gap={spacing.xs} {...props}>
      <Group justify="space-between" gap="xs">
        <Text size="sm" fw={500}>
          {label}
        </Text>
        <CopyButton value={value}>
          {({ copied, copy }) => (
            <Button
              variant="subtle"
              size="compact-sm"
              leftSection={
                copied ? (
                  <IconCheck size={14} strokeWidth={1.5} />
                ) : (
                  <IconCopy size={14} strokeWidth={1.5} />
                )
              }
              onClick={copy}
            >
              {copied
                ? t(
                    'screens.settings.developerApps.credentials.copied',
                    'Copied',
                  )
                : t('screens.settings.developerApps.credentials.copy', 'Copy')}
            </Button>
          )}
        </CopyButton>
      </Group>
      <Code block style={{ wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
        {value}
      </Code>
    </Stack>
  );
}
