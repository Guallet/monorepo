import * as Sentry from '@sentry/nestjs';
import type { BetterAuthOptions } from 'better-auth';
import { isAPIError } from 'better-auth/api';

type OnAuthApiError = NonNullable<
  NonNullable<BetterAuthOptions['onAPIError']>['onError']
>;

/**
 * Logs and reports the failures of the `/auth/*` endpoints. Better Auth answers
 * those requests itself, so `ErrorReportingFilter` never sees their errors.
 * This also replaces Better Auth's own logging of them.
 */
export const onAuthApiError: OnAuthApiError = (error, ctx) => {
  // The client's own errors, such as a wrong password.
  if (isAPIError(error) && error.statusCode < 500) {
    return;
  }
  ctx.logger.error('Auth request failed', error);
  Sentry.captureException(error);
};
