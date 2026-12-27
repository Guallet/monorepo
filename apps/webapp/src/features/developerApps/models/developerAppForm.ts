import type {
  CreateDeveloperAppRequest,
  DeveloperAppDto,
  DeveloperAppType,
  UpdateDeveloperAppRequest,
} from '@guallet/api-client';
import type { TFunction } from 'i18next';
import { isHttpsUrl } from '@/utils/httpsUrl';

export const MAX_APP_NAME_LENGTH = 64;
export const MAX_REDIRECT_URIS = 10;
export const MAX_DEVELOPER_APPS = 10;

export type DeveloperAppFormValues = {
  name: string;
  type: DeveloperAppType;
  /** One redirect URI per line. */
  redirectUris: string;
  homepageUrl: string;
  privacyPolicyUrl: string;
  termsUrl: string;
};

export const EMPTY_DEVELOPER_APP_FORM: DeveloperAppFormValues = {
  name: '',
  type: 'confidential',
  redirectUris: '',
  homepageUrl: '',
  privacyPolicyUrl: '',
  termsUrl: '',
};

export function toFormValues(app: DeveloperAppDto): DeveloperAppFormValues {
  return {
    name: app.name,
    type: app.type,
    redirectUris: app.redirectUris.join('\n'),
    homepageUrl: app.homepageUrl ?? '',
    privacyPolicyUrl: app.privacyPolicyUrl ?? '',
    termsUrl: app.termsUrl ?? '',
  };
}

/** The non-empty lines, trimmed and without repeats. */
export function parseRedirectUris(value: string): string[] {
  return [
    ...new Set(
      value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];
}

const optionalUrl = (value: string) => value.trim() || null;

export function toCreateRequest(
  values: DeveloperAppFormValues,
): CreateDeveloperAppRequest {
  return {
    name: values.name.trim(),
    type: values.type,
    redirectUris: parseRedirectUris(values.redirectUris),
    homepageUrl: optionalUrl(values.homepageUrl),
    privacyPolicyUrl: optionalUrl(values.privacyPolicyUrl),
    termsUrl: optionalUrl(values.termsUrl),
  };
}

/**
 * Only the fields that differ from the saved app, so that a save cannot undo
 * a change made elsewhere. An emptied URL is cleared.
 */
export function toUpdateRequest(
  values: DeveloperAppFormValues,
  app: DeveloperAppDto,
): UpdateDeveloperAppRequest {
  const next = toCreateRequest(values);
  return {
    ...(next.name !== app.name && { name: next.name }),
    ...(next.redirectUris.join('\n') !== app.redirectUris.join('\n') && {
      redirectUris: next.redirectUris,
    }),
    ...(next.homepageUrl !== app.homepageUrl && {
      homepageUrl: next.homepageUrl,
    }),
    ...(next.privacyPolicyUrl !== app.privacyPolicyUrl && {
      privacyPolicyUrl: next.privacyPolicyUrl,
    }),
    ...(next.termsUrl !== app.termsUrl && { termsUrl: next.termsUrl }),
  };
}

/**
 * Checks the form's shape. The server checks the redirect URIs in full
 * (https for confidential apps; loopback or custom schemes for public ones)
 * and the form shows its reason.
 */
export function validateDeveloperAppForm(
  values: DeveloperAppFormValues,
  t: TFunction,
): Partial<Record<keyof DeveloperAppFormValues, string>> {
  const errors: Partial<Record<keyof DeveloperAppFormValues, string>> = {};
  const name = values.name.trim();
  if (name === '') {
    errors.name = t(
      'screens.settings.developerApps.form.name.required',
      'Name is required',
    );
  } else if (name.length > MAX_APP_NAME_LENGTH) {
    errors.name = t('screens.settings.developerApps.form.name.tooLong', {
      max: MAX_APP_NAME_LENGTH,
      defaultValue: 'Use at most {{max}} characters',
    });
  }

  const redirectUris = parseRedirectUris(values.redirectUris);
  if (redirectUris.length === 0) {
    errors.redirectUris = t(
      'screens.settings.developerApps.form.redirectUris.required',
      'Add at least one redirect URI',
    );
  } else if (redirectUris.length > MAX_REDIRECT_URIS) {
    errors.redirectUris = t(
      'screens.settings.developerApps.form.redirectUris.tooMany',
      {
        max: MAX_REDIRECT_URIS,
        defaultValue: 'Use at most {{max}} redirect URIs',
      },
    );
  } else if (!redirectUris.every(isAbsoluteUri)) {
    errors.redirectUris = t(
      'screens.settings.developerApps.form.redirectUris.invalid',
      'Each line must be a full URI, such as https://example.com/callback',
    );
  }

  for (const field of [
    'homepageUrl',
    'privacyPolicyUrl',
    'termsUrl',
  ] as const) {
    const value = values[field].trim();
    if (value && !isHttpsUrl(value)) {
      errors[field] = t(
        'screens.settings.developerApps.form.url.invalid',
        'Use a full https:// address',
      );
    }
  }
  return errors;
}

function isAbsoluteUri(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}
