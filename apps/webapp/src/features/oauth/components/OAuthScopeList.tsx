import { List, ThemeIcon } from '@mantine/core';
import type { ListProps } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { describeOAuthScope } from '../models/oauthScopes';

interface OAuthScopeListProps extends Omit<ListProps, 'children'> {
  scopes: string[];
}

export function OAuthScopeList({
  scopes,
  ...props
}: Readonly<OAuthScopeListProps>) {
  const { t } = useTranslation();

  return (
    <List
      spacing="sm"
      size="sm"
      icon={
        <ThemeIcon size="sm" radius="xl" variant="light">
          <IconCheck size={14} />
        </ThemeIcon>
      }
      {...props}
    >
      {scopes.map((scope) => (
        <List.Item key={scope}>{describeOAuthScope(scope, t)}</List.Item>
      ))}
    </List>
  );
}
