import { Alert, Anchor, Group } from '@mantine/core';
import type { AlertProps } from '@mantine/core';
import type { OAuthAppInfoDto } from '@guallet/api-client';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface OAuthUnverifiedAppNoticeProps extends Omit<AlertProps, 'children'> {
  appInfo: OAuthAppInfoDto;
}

/**
 * Apps registered in Developer apps are not reviewed by Guallet: say so, and
 * link the app's own policies when it gave them.
 */
export function OAuthUnverifiedAppNotice({
  appInfo,
  ...props
}: Readonly<OAuthUnverifiedAppNoticeProps>) {
  const { t } = useTranslation();

  return (
    <Alert
      color="yellow"
      variant="light"
      icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
      title={t('oauth.consent.unverified.title', 'Unverified app')}
      {...props}
    >
      {appInfo.createdBy
        ? t(
            'oauth.consent.unverified.messageWithCreator',
            '{{name}} was created by {{creator}}, a Guallet user. Guallet has not reviewed it. Only allow it if you trust its creator.',
            { name: appInfo.name, creator: appInfo.createdBy },
          )
        : t(
            'oauth.consent.unverified.message',
            '{{name}} was created by a Guallet user. Guallet has not reviewed it. Only allow it if you trust its creator.',
            { name: appInfo.name },
          )}
      {(appInfo.privacyPolicyUrl || appInfo.termsUrl) && (
        <Group gap="md" mt="xs">
          {appInfo.privacyPolicyUrl && (
            <Anchor
              size="sm"
              href={appInfo.privacyPolicyUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('oauth.consent.privacyPolicy', "App's privacy policy")}
            </Anchor>
          )}
          {appInfo.termsUrl && (
            <Anchor
              size="sm"
              href={appInfo.termsUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('oauth.consent.terms', "App's terms")}
            </Anchor>
          )}
        </Group>
      )}
    </Alert>
  );
}
