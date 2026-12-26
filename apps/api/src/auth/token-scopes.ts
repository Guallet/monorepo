import { ForbiddenException } from '@nestjs/common';
import type { ApiScope } from './api-scopes';
import type { UserPrincipal } from './user-principal';

/** Whether the caller holds the scope. A session may do everything. */
export const hasScope = (user: UserPrincipal, scope: ApiScope): boolean =>
  user.auth.type === 'session' || user.auth.scopes.includes(scope);

/**
 * For a request option that needs more than the scopes on the handler's
 * `@ApiScopes(...)`. Call it before any change is saved.
 */
export const assertHasScope = (
  user: UserPrincipal,
  scope: ApiScope,
  purpose: string,
): void => {
  if (!hasScope(user, scope)) {
    throw new ForbiddenException(`${purpose} needs the scope: ${scope}`);
  }
};
