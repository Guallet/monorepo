import type { NodeOptions } from '@sentry/node';
import { onUnhandledRejectionIntegration } from '@sentry/node';

/**
 * Sentry settings for the MCP server. Without `SENTRY_DSN` nothing is sent.
 *
 * The SDK also reads `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` and
 * `SENTRY_TRACES_SAMPLE_RATE` itself.
 */
export const buildSentryOptions = (
  environment: NodeJS.ProcessEnv,
): NodeOptions => ({
  dsn: environment.SENTRY_DSN,
  enabled: Boolean(environment.SENTRY_DSN),
  // Exit after an unhandled rejection, as Node does by itself.
  integrations: [onUnhandledRejectionIntegration({ mode: 'strict' })],
  // Requests hold access tokens, and answers hold financial data. The SDK
  // collects all of this unless told not to.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    genAI: { inputs: false, outputs: false },
    stackFrameVariables: false,
  },
  // Links an error here with the one in the API that caused it.
  tracePropagationTargets: environment.GUALLET_API_URL
    ? [environment.GUALLET_API_URL]
    : [],
});
