import { useTranslation } from 'react-i18next';

export type ConnectionHealth = 'active' | 'paused' | 'attention';

/**
 * Maps the API's connection test codes to messages that say what went wrong
 * and what the user can do about it.
 */
export function useConnectionStatusText() {
  const { t } = useTranslation();

  function describeStatus(status: string | null | undefined): string {
    switch (status) {
      case 'ok':
        return t(
          'classification.status.ok',
          'The service answered the test request.',
        );
      case 'blocked':
        return t(
          'classification.status.blocked',
          'This address is not allowed. Use a public HTTPS address, or ask your administrator to allow it.',
        );
      case 'auth':
        return t(
          'classification.status.auth',
          'The service rejected the credentials. Check the authentication method and credential.',
        );
      case 'rate_limit':
        return t(
          'classification.status.rateLimit',
          'The service is limiting requests. Suggestions resume automatically.',
        );
      case 'protocol':
        return t(
          'classification.status.protocol',
          'The service answered in an unexpected format. Check that the address ends in /v1 and the model is correct.',
        );
      case 'unavailable':
        return t(
          'classification.status.unavailable',
          'The service could not be reached. Check the address and that the service is running.',
        );
      default:
        return t('classification.status.untested', 'Not tested yet.');
    }
  }

  return { describeStatus };
}

/**
 * Whether suggestions are flowing. Only `isActive` decides that: the worker
 * keeps using an active connection after a temporary failure such as a rate
 * limit. An inactive one needs attention when a failure switched it off.
 */
export function connectionHealth(connection: {
  isActive: boolean;
  lastTestStatus: string | null;
}): ConnectionHealth {
  if (connection.isActive) return 'active';
  return hasFailedTest(connection) ? 'attention' : 'paused';
}

/** Whether the last test failed, which an active connection shows as a warning. */
export function hasFailedTest(connection: {
  lastTestStatus: string | null;
}): boolean {
  return Boolean(
    connection.lastTestStatus && connection.lastTestStatus !== 'ok',
  );
}
