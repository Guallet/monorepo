export interface User {
  name: string;
  email: string;
  profile_src: string;
}

/** The email address changes through Better Auth, which verifies it first. */
export type UpdateUserRequest = {
  name?: string;
  profile_src?: string;
};

export type CreateUserRequest = {
  name: string;
  email: string;
  profile_src: string;
};

export interface UserSettings {
  currencies: {
    default_currency: string | null;
    preferred_currencies: string[];
  };
  date_format?: DateFormat | null;
  /** Language of the user's emails. Null until one is saved. */
  language: Language | null;
}

export type UpdateUserSettingsRequest = {
  currencies?: {
    default_currency?: string;
    preferred_currencies?: string[];
  };
  date_format?: DateFormat;
  language?: Language;
  /** Saved as the language only if the user has none yet. */
  initial_language?: Language;
};

/** Allowed date format values */
export const ALLOWED_DATE_FORMATS = [
  'MM/DD/YYYY',
  'DD/MM/YYYY',
  'YYYY/MM/DD',
] as const;

export type DateFormat = (typeof ALLOWED_DATE_FORMATS)[number];

/** Languages the API can send emails in */
export const SUPPORTED_LANGUAGES = ['en', 'es'] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** Matches a language tag such as `es-MX`, ignoring its region. */
export function toSupportedLanguage(
  languageTag: string | null | undefined,
): Language | undefined {
  const base = languageTag?.toLowerCase().split('-')[0];
  return SUPPORTED_LANGUAGES.find((language) => language === base);
}
