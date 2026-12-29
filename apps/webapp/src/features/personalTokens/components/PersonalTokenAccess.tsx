import type { PersonalTokenScope } from '@guallet/api-client';
import { Text, TextProps } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useResourceLabels } from '../hooks/useResourceLabels';
import { summarizeTokenAccess } from '../models/personalTokenScopes';

interface PersonalTokenAccessProps extends TextProps {
  scopes: PersonalTokenScope[];
}

/** What a token may do, such as "Accounts (read) · Budgets (read and write)". */
export function PersonalTokenAccess({
  scopes,
  ...props
}: Readonly<PersonalTokenAccessProps>) {
  const { t } = useTranslation();
  const resourceLabels = useResourceLabels();
  const { resources, profile, email } = summarizeTokenAccess(scopes);

  const parts = resources.map(({ resource, access }) => {
    const options = { resource: resourceLabels[resource] };
    if (access === 'read') {
      return t('screens.settings.personalTokens.row.access.read', {
        ...options,
        defaultValue: '{{resource}} (read)',
      });
    }
    return access === 'write'
      ? t('screens.settings.personalTokens.row.access.write', {
          ...options,
          defaultValue: '{{resource}} (read and write)',
        })
      : t('screens.settings.personalTokens.row.access.writeOnly', {
          ...options,
          defaultValue: '{{resource}} (write only)',
        });
  });
  if (profile) {
    parts.push(
      t(
        'screens.settings.personalTokens.form.scopes.profile',
        'Your name and profile',
      ),
    );
  }
  if (email) {
    parts.push(
      t(
        'screens.settings.personalTokens.form.scopes.email',
        'Your email address',
      ),
    );
  }

  return (
    <Text size="xs" {...props}>
      {parts.join(' · ')}
    </Text>
  );
}
