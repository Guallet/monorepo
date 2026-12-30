import type { Breadcrumb } from '@sentry/react-native';

const URL_FIELDS = ['url', 'from', 'to'];

/**
 * Removes query strings from the addresses in a breadcrumb: they can hold what
 * the user searched for, or a token.
 */
export function removeQueryStrings(breadcrumb: Breadcrumb): Breadcrumb {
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
