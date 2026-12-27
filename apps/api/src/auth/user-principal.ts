/** How the caller of a request authenticated. */
export type AuthContext =
  /** A Better Auth session cookie: the webapp or the mobile app. */
  | { type: 'session' }
  /** An OAuth access token issued to an external app for this API. */
  | { type: 'oauth'; clientId: string; scopes: string[] }
  /** A personal access token the user created for their own scripts. */
  | { type: 'pat'; keyId: string; scopes: string[] };

/** The authentication context of a token request. */
export type TokenAuthContext = Exclude<AuthContext, { type: 'session' }>;

/**
 * Who is calling with a token: one OAuth app acting for one user, or one
 * personal token. Rate limits and idempotency keys are kept per caller.
 */
export const tokenCaller = (userId: string, auth: TokenAuthContext): string =>
  auth.type === 'pat'
    ? `pat:${auth.keyId}`
    : `oauth:${auth.clientId}:${userId}`;

/** The authentication context of a principal built from a session. */
const SESSION_AUTH: AuthContext = Object.freeze({ type: 'session' });

export class UserPrincipal {
  id: string;
  email: string;
  roles: UserRole[];
  auth: AuthContext;

  constructor(
    id: string,
    email: string,
    roles: UserRole[] = [],
    auth: AuthContext = SESSION_AUTH,
  ) {
    this.id = id;
    this.email = email;
    this.roles = roles;
    this.auth = auth;
  }

  isAdmin(): boolean {
    return this.roles.includes('admin');
  }
}

export type UserRole = 'admin' | 'beta';
