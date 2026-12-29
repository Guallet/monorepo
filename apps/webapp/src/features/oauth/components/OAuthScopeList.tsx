import { List, Stack, Text, ThemeIcon } from '@mantine/core';
import type { StackProps } from '@mantine/core';
import { IconCheck, IconPencil } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { describeOAuthScope, groupOAuthScopes } from '../models/oauthScopes';

interface OAuthScopeListProps extends StackProps {
  scopes: string[];
}

/**
 * Every requested scope in plain words. Scopes that change data are listed
 * apart, so they cannot get lost among the read scopes.
 */
export function OAuthScopeList({
  scopes,
  ...props
}: Readonly<OAuthScopeListProps>) {
  const { t } = useTranslation();
  const { read, write } = groupOAuthScopes(scopes);

  return (
    <Stack gap="sm" {...props}>
      {read.length > 0 && (
        <List
          spacing="sm"
          size="sm"
          icon={
            <ThemeIcon size="sm" radius="xl" variant="light">
              <IconCheck size={14} />
            </ThemeIcon>
          }
        >
          {read.map((scope) => (
            <List.Item key={scope}>{describeOAuthScope(scope, t)}</List.Item>
          ))}
        </List>
      )}
      {write.length > 0 && (
        <Stack gap="xs">
          {read.length > 0 && (
            <Text size="sm" fw={500}>
              {t('oauth.scopes.changeHeading', 'It will also be able to:')}
            </Text>
          )}
          <List
            spacing="sm"
            size="sm"
            icon={
              <ThemeIcon size="sm" radius="xl" variant="light" color="warning">
                <IconPencil size={14} />
              </ThemeIcon>
            }
          >
            {write.map((scope) => (
              <List.Item key={scope}>{describeOAuthScope(scope, t)}</List.Item>
            ))}
          </List>
        </Stack>
      )}
    </Stack>
  );
}
