import {
  onUnhandledRejectionIntegration,
  rewriteFramesIntegration,
} from '@sentry/nestjs';
import type { NodeOptions, StackFrame } from '@sentry/nestjs';
import { resolve, sep } from 'node:path';

const APP_FOLDER = resolve(__dirname, '..') + sep;

/**
 * Marks only the API's own files as app code. Source maps also rename the files
 * of libraries, which Sentry then no longer recognises.
 */
export const markAppFrame = (frame: StackFrame): StackFrame => ({
  ...frame,
  in_app:
    frame.filename?.startsWith(APP_FOLDER) === true &&
    !frame.filename.includes(`${sep}node_modules${sep}`),
});

const buildTracesSampler = (
  rate: string | undefined,
): NodeOptions['tracesSampler'] => (rate ? () => Number(rate) : undefined);

/**
 * Sentry settings for the API. Without `SENTRY_DSN` nothing is sent.
 *
 * The SDK also reads `SENTRY_RELEASE` itself.
 */
export const buildSentryOptions = (
  environment: NodeJS.ProcessEnv,
): NodeOptions => ({
  dsn: environment.SENTRY_DSN,
  enabled: Boolean(environment.SENTRY_DSN),
  environment:
    environment.SENTRY_ENVIRONMENT || environment.ENVIRONMENT || 'development',
  // A sampler, because `tracesSampleRate` gives way to the decision in the trace
  // headers of the request: the webapp and the mobile app trace everything.
  tracesSampler: buildTracesSampler(environment.SENTRY_TRACES_SAMPLE_RATE),
  integrations: [
    rewriteFramesIntegration({ iteratee: markAppFrame }),
    // Exit after an unhandled rejection, as Node does by itself. Otherwise a
    // failed start would leave a process running that never serves.
    onUnhandledRejectionIntegration({ mode: 'strict' }),
  ],
  // Requests hold financial data and credentials. The SDK collects all of
  // this unless told not to.
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    stackFrameVariables: false,
  },
  // The API calls banks, AI providers and addresses that users choose. None
  // of them should receive trace headers.
  tracePropagationTargets: [],
});
