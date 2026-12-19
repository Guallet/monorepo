import type { TFunction } from 'i18next';

/** Human-readable description of each scope the MCP server may request. */
export function describeOAuthScope(scope: string, t: TFunction): string {
  switch (scope) {
    case 'openid':
      return t('oauth.scopes.openid', 'Confirm who you are');
    case 'profile':
      return t('oauth.scopes.profile', 'See your name and profile picture');
    case 'email':
      return t('oauth.scopes.email', 'See your email address');
    case 'offline_access':
      return t(
        'oauth.scopes.offlineAccess',
        'Stay connected until you disconnect it',
      );
    case 'guallet:read':
      return t(
        'oauth.scopes.gualletRead',
        'Read your accounts, transactions, categories, budgets, saving goals and regular payments. It cannot change anything.',
      );
    default:
      return scope;
  }
}
