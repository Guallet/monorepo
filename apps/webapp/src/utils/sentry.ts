import { BuildConfig } from '@/build.config';
import * as Sentry from '@sentry/react';
import { cleanBreadcrumb } from './sentryPrivacy';
import { getTraceTargets } from './sentryTraceTargets';

const { VITE_SENTRY_DSN, VITE_SENTRY_ENABLED, VITE_VERCEL_ENV, MODE, DEV } =
  import.meta.env;

// The router's tracing is added in main.tsx. Importing the router here would
// load the whole app before Sentry is ready to report its errors.
Sentry.init({
  dsn: VITE_SENTRY_DSN,
  // Environment variables are always text.
  enabled: VITE_SENTRY_ENABLED === 'true' && !DEV,
  // Vercel sets this one: production, preview or development.
  environment: VITE_VERCEL_ENV || MODE,
  // The SDK collects all of this unless told not to.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ['user-agent'] }, response: false },
    httpBodies: [],
    urlQueryParams: false,
    stackFrameVariables: false,
  },
  beforeBreadcrumb: cleanBreadcrumb,
  tracesSampleRate: 1,
  // Links an error here with the one in the API that caused it.
  tracePropagationTargets: getTraceTargets(BuildConfig.BASE_API_URL),
});
