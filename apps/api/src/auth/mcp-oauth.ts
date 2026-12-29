/** Read-only access to the user's Guallet data through the MCP app. */
export const MCP_READ_SCOPE = 'guallet:read';

export const MCP_OAUTH_SCOPES = [
  'openid',
  'profile',
  'email',
  'offline_access',
  MCP_READ_SCOPE,
] as const;
