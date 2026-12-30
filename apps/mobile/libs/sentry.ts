import { isRunningInExpoGo } from 'expo';
import * as Updates from 'expo-updates';
import * as Sentry from '@sentry/react-native';
import { BuildConfig } from '@/BuildConfig';
import { cleanBreadcrumb, cleanReport } from './sentryPrivacy';
import { getTraceTargets } from './sentryTraceTargets';

const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  // debug: __DEV__,
  // Keeps IP addresses, headers and the ids in routes out of the reports.
  sendDefaultPii: false,
  beforeBreadcrumb: cleanBreadcrumb,
  beforeSend: cleanReport,
  beforeSendTransaction: cleanReport,
  enabled: Boolean(dsn) && !__DEV__,
  // The EAS channel of the build: development, preview or production.
  // Builds made without EAS have none.
  environment: Updates.channel || 'local',
  // Links an error here with the one in the API that caused it. By default
  // every address would get the trace headers.
  tracePropagationTargets: getTraceTargets(BuildConfig.BASE_API_URL),
  integrations: [
    Sentry.expoRouterIntegration({
      enableTimeToInitialDisplay: !isRunningInExpoGo(),
    }),
  ],
  enableNativeFramesTracking: !isRunningInExpoGo(),
  // Off, because the SDK would send everything written to the console. Failed
  // changes are logged with the transaction or saving goal the user entered.
  enableLogs: false,
  // Set tracesSampleRate to 1.0 to capture 100% of transactions for tracing.
  // We recommend adjusting this value in production.
  // Learn more at
  // https://docs.sentry.io/platforms/react-native/configuration/options/#traces-sample-rate
  tracesSampleRate: 1.0,
  // profilesSampleRate is relative to tracesSampleRate.
  // Here, we'll capture profiles for 100% of transactions.
  profilesSampleRate: 1.0,
  // Record session replays for 100% of errors and 10% of sessions
  replaysOnErrorSampleRate: 1.0,
  replaysSessionSampleRate: 0.1,
});
