import type { TFunction } from 'i18next';

/**
 * Plain-language description of each scope an app may request, used by the
 * consent page and Settings → Connected apps so both say the same thing.
 */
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
        'Read your accounts, transactions, categories, budgets, properties, saving goals and regular payments. It cannot change anything.',
      );
    case 'accounts:read':
      return t(
        'oauth.scopes.accountsRead',
        'Read your accounts and their balances',
      );
    case 'accounts:write':
      return t(
        'oauth.scopes.accountsWrite',
        'Create, change and delete your accounts',
      );
    case 'institutions:read':
      return t('oauth.scopes.institutionsRead', 'Read your institutions');
    case 'institutions:write':
      return t(
        'oauth.scopes.institutionsWrite',
        'Create, change and delete your institutions',
      );
    case 'transactions:read':
      return t('oauth.scopes.transactionsRead', 'Read your transactions');
    case 'transactions:write':
      return t(
        'oauth.scopes.transactionsWrite',
        'Create, change and delete your transactions',
      );
    case 'categories:read':
      return t(
        'oauth.scopes.categoriesRead',
        'Read your categories and categorisation rules',
      );
    case 'categories:write':
      return t(
        'oauth.scopes.categoriesWrite',
        'Create, change and delete your categories and categorisation rules',
      );
    case 'budgets:read':
      return t(
        'oauth.scopes.budgetsRead',
        'Read your budgets, saving goals and regular payments',
      );
    case 'budgets:write':
      return t(
        'oauth.scopes.budgetsWrite',
        'Create, change and delete your budgets, saving goals and regular payments',
      );
    case 'properties:read':
      return t(
        'oauth.scopes.propertiesRead',
        'Read your properties, with their addresses, notes and values',
      );
    case 'properties:write':
      return t(
        'oauth.scopes.propertiesWrite',
        'Create, change and delete your properties',
      );
    case 'reports:read':
      return t('oauth.scopes.reportsRead', 'Read reports about your finances');
    default:
      return scope;
  }
}

export interface GroupedOAuthScopes {
  /** Scopes that let the app change data. */
  write: string[];
  /** Everything else: reading data and identity. */
  read: string[];
}

/** Splits scopes into those that change data and the rest, in order. */
export function groupOAuthScopes(scopes: string[]): GroupedOAuthScopes {
  return {
    write: scopes.filter(isWriteScope),
    read: scopes.filter((scope) => !isWriteScope(scope)),
  };
}

export function isWriteScope(scope: string): boolean {
  return scope.endsWith(':write');
}
