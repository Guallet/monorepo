import siteConfig from '@generated/docusaurus.config';
import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';

const dsn = siteConfig.customFields?.sentryDsn;

// Loaded on demand, so that a site without a DSN doesn't download it.
if (ExecutionEnvironment.canUseDOM && typeof dsn === 'string' && dsn) {
  void import('@sentry/browser')
    .then((Sentry) =>
      Sentry.init({
        dsn,
        // The SDK collects all of this unless told not to. A search is in the
        // query string.
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpHeaders: { request: { allow: ['user-agent'] }, response: false },
          httpBodies: [],
          urlQueryParams: false,
          stackFrameVariables: false,
        },
        // The history of clicks and pages would hold those addresses too.
        maxBreadcrumbs: 0,
      }),
    )
    // Blocked by the browser: the site works without it.
    .catch(() => undefined);
}
