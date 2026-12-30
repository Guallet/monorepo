import type { Breadcrumb } from '@sentry/react';

const URL_FIELDS = ['url', 'from', 'to'];

/**
 * Removes console breadcrumbs, which hold whatever was logged, addresses and
 * API answers included, and cleans the others.
 */
export function cleanBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  return breadcrumb.category === 'console'
    ? null
    : removeQueryStrings(breadcrumb);
}

/**
 * Removes query strings from the addresses in a breadcrumb: they can hold a
 * password reset token, a signed OAuth request or what the user searched for.
 * `dataCollection` does this for the rest of a report, but not for breadcrumbs.
 */
function removeQueryStrings(breadcrumb: Breadcrumb): Breadcrumb {
  if (!breadcrumb.data) {
    return breadcrumb;
  }

  const data = { ...breadcrumb.data };
  for (const field of URL_FIELDS) {
    const value: unknown = data[field];
    if (typeof value === 'string') {
      data[field] = value.split(/[?#]/, 1)[0];
    }
  }
  return { ...breadcrumb, data };
}
