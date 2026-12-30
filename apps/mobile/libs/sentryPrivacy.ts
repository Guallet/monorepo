import type { Breadcrumb, Event } from '@sentry/react-native';

const URL_FIELDS = new Set(['url', 'from', 'to', 'http.url', 'url.full']);
const QUERY_FIELDS = new Set([
  'http.query',
  'http.fragment',
  'url.query',
  'url.fragment',
]);

function cleanData<T extends Record<string, unknown>>(data: T): T {
  const entries = Object.entries(data)
    .filter(([field]) => !QUERY_FIELDS.has(field))
    .map(([field, value]) => [
      field,
      URL_FIELDS.has(field) && typeof value === 'string'
        ? value.split(/[?#]/, 1)[0]
        : value,
    ]);
  return Object.fromEntries(entries) as T;
}

/**
 * Removes query strings from the addresses in a breadcrumb: they can hold what
 * the user searched for, or a token. Console breadcrumbs are dropped, because
 * they hold whatever was logged.
 */
export function cleanBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  if (breadcrumb.category === 'console') {
    return null;
  }
  return breadcrumb.data
    ? { ...breadcrumb, data: cleanData(breadcrumb.data) }
    : breadcrumb;
}

/**
 * Does the same for a whole error or performance report. The native SDKs add
 * breadcrumbs after `beforeBreadcrumb` has run, and `sendDefaultPii: false`
 * keeps most query strings in the spans of requests.
 */
export function cleanReport<T extends Event>(event: T): T {
  const trace = event.contexts?.trace;
  return {
    ...event,
    ...(event.breadcrumbs && {
      breadcrumbs: event.breadcrumbs
        .map(cleanBreadcrumb)
        .filter((breadcrumb) => breadcrumb !== null),
    }),
    ...(event.spans && {
      spans: event.spans.map((span) => ({
        ...span,
        data: cleanData(span.data),
      })),
    }),
    ...(trace?.data && {
      contexts: {
        ...event.contexts,
        trace: { ...trace, data: cleanData(trace.data) },
      },
    }),
  };
}
