/** Scopes a personal access token can be granted. */
export type PersonalTokenScope =
  | 'accounts:read'
  | 'accounts:write'
  | 'institutions:read'
  | 'institutions:write'
  | 'transactions:read'
  | 'transactions:write'
  | 'categories:read'
  | 'categories:write'
  | 'budgets:read'
  | 'budgets:write'
  | 'properties:read'
  | 'properties:write'
  | 'reports:read'
  | 'profile'
  | 'email';

/** Lifetimes, in days, a personal access token can be created with. */
export type PersonalTokenExpiryDays = 7 | 30 | 90 | 365;

export interface PersonalTokenDto {
  id: string;
  name: string;
  /** The token's first characters, to tell tokens apart. */
  start: string;
  scopes: PersonalTokenScope[];
  createdAt: string;
  expiresAt: string;
  lastUsedAt: string | null;
}

export interface CreatedPersonalTokenDto extends PersonalTokenDto {
  /** The full token. The API returns it only once, when it is created. */
  token: string;
}

export interface CreatePersonalTokenRequest {
  name: string;
  scopes: PersonalTokenScope[];
  expiresInDays: PersonalTokenExpiryDays;
}
