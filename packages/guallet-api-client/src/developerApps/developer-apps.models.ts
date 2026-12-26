/**
 * `confidential`: a server-side app that keeps a client secret.
 * `public`: a native, desktop or command-line app that relies on
 * PKCE alone.
 */
export type DeveloperAppType = 'confidential' | 'public';

/** An OAuth app the user registered, without its secret. */
export interface DeveloperAppDto {
  /** The OAuth client ID. */
  clientId: string;
  name: string;
  type: DeveloperAppType;
  redirectUris: string[];
  homepageUrl: string | null;
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedDeveloperAppDto extends DeveloperAppDto {
  /** A confidential app's secret. Returned only once; null for public apps. */
  clientSecret: string | null;
}

export interface DeveloperAppSecretDto {
  /** The new secret. The previous one has stopped working. */
  clientSecret: string;
}

export interface CreateDeveloperAppRequest {
  name: string;
  type: DeveloperAppType;
  redirectUris: string[];
  homepageUrl?: string | null;
  privacyPolicyUrl?: string | null;
  termsUrl?: string | null;
}

/** Fields to change; `null` clears an optional URL. */
export interface UpdateDeveloperAppRequest {
  name?: string;
  redirectUris?: string[];
  homepageUrl?: string | null;
  privacyPolicyUrl?: string | null;
  termsUrl?: string | null;
}

/** Whether users can register apps on this server. */
export interface DeveloperAppsSettingsDto {
  enabled: boolean;
}
