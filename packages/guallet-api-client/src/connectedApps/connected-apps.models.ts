/** api: the Guallet API. mcp: the read-only MCP server. */
export type ConnectedAppResource = 'api' | 'mcp';

/** An app the user allowed to access their data. */
export interface ConnectedAppDto {
  clientId: string;
  name: string;
  homepageUrl: string | null;
  /** Where the app sends users back to. */
  redirectHosts: string[];
  /** Display name of the user who registered the app, if a user did. */
  createdBy: string | null;
  scopes: string[];
  resources: ConnectedAppResource[];
  grantedAt: string;
  updatedAt: string;
  /** When the app last used this access (to about five minutes); null if never. */
  lastUsedAt: string | null;
}

/** What the consent page shows about an app asking for access. */
export interface OAuthAppInfoDto {
  clientId: string;
  name: string;
  homepageUrl: string | null;
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  /** Display name of the user who registered the app in Developer apps. */
  createdBy: string | null;
  /** Registered by a Guallet user, so not reviewed by Guallet. */
  userRegistered: boolean;
}
