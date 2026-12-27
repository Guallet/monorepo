import { Alert, Anchor, Group, Text } from '@mantine/core';
import type { AlertProps } from '@mantine/core';
import type { OAuthAppInfoDto } from '@guallet/api-client';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';

interface OAuthUnverifiedAppNoticeProps extends Omit<AlertProps, 'children'> {
  appInfo: OAuthAppInfoDto;
}

/**
 * Guallet reviews no app, whether a user registered it in Developer apps or it
 * registered itself: say so, and link the app's own policies if it gave them.
 */
export function OAuthUnverifiedAppNotice({
  appInfo,
  ...props
}: Readonly<OAuthUnverifiedAppNoticeProps>) {
  const { t } = useTranslation();

  return (
    <Alert
      color="warning"
      variant="light"
      icon={<IconAlertTriangle size={20} strokeWidth={1.5} />}
      title={t('oauth.consent.unverified.title', 'Unverified app')}
      {...props}
    >
      <Text size="sm">
        {appInfo.userRegistered
          ? t(
              'oauth.consent.unverified.message',
              'A Guallet user created this app. Guallet has not reviewed it. Only allow it if you trust its creator.',
            )
          : t(
              'oauth.consent.unverified.selfRegistered',
              'Guallet cannot confirm who made this app. Only allow it if you started this from an app you trust, and check where it returns you.',
            )}
      </Text>
      {/* Chosen by whoever registered the app, so kept out of our own words. */}
      {appInfo.name && (
        <Text size="sm" mt="xs" truncate>
          {t('oauth.consent.unverified.app', 'App:')} “{appInfo.name}”
        </Text>
      )}
      {appInfo.createdBy && (
        <Text size="sm" truncate>
          {t('oauth.consent.unverified.creator', 'Creator:')} “
          {appInfo.createdBy}”
        </Text>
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
