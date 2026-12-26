import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request, Response } from 'express';
import { AppConfig } from 'src/configuration';
import { AccessTokenVerifier } from './access-token.verifier';
import { ApiTokenRateLimiter, READ_METHODS } from './api-token-rate-limiter';
import { OAuthAppUsageRecorder } from './oauth-app-usage.recorder';
import type { ApiScope } from './api-scopes';
import { API_SCOPES_KEY } from './api-scopes.decorator';
import { isPersonalToken } from './personal-access-tokens';
import { PersonalTokenVerifier } from './personal-token.verifier';
import { UserPrincipal } from './user-principal';

/** Metadata keys of `@AllowAnonymous()` and `@OptionalAuth()`. */
const PUBLIC_KEY = 'PUBLIC';
const OPTIONAL_KEY = 'OPTIONAL';

/**
 * Metadata of the library's role and permission decorators (`@Roles()`,
 * `@OrgRoles()`, …). Its own guard is disabled, so nothing enforces them:
 * a route that carries one is refused rather than left open.
 */
const UNSUPPORTED_KEYS = [
  'ROLES',
  'ORG_ROLES',
  'REQUIRE_ACTIVE_ORG',
  'USER_HAS_PERMISSION',
  'MEMBER_HAS_PERMISSION',
];

interface SessionUser {
  id: string;
  email: string;
}

interface SessionResult {
  user: SessionUser;
}

export type AuthenticatedRequest = Request & {
  /** Better Auth session; `null` for token requests and anonymous calls. */
  session?: SessionResult | null;
  user?: SessionUser | null;
  /** Set for every authenticated request, whatever the credential. */
  principal?: UserPrincipal;
};

/**
 * The API's global authentication guard. It replaces the session guard of
 * `@thallesp/nestjs-better-auth` and accepts three credentials:
 *
 * - **Session cookie** (webapp, mobile): same behaviour as before, including
 *   `@AllowAnonymous()` and `@OptionalAuth()`.
 * - **OAuth access token** (`Authorization: Bearer <jwt>`) issued to an
 *   external app for this API (`API_RESOURCE_URL`). The user's consent for
 *   its client must still grant the endpoint's scopes.
 * - **Personal access token** (`Authorization: Bearer gua_pat_…`) a user
 *   created for their own scripts, with its own scopes and rate limit.
 *
 * Endpoints are closed to both kinds of token by default: the handler must be
 * marked `@ApiScopes(...)` and the token must grant every listed scope.
 *
 * A request may carry one credential, not both. `@AllowAnonymous()` routes
 * ignore bearer tokens, so routes with their own scheme (such as the MCP
 * internal endpoints) are unaffected.
 */
@Injectable()
export class ApiAuthGuard implements CanActivate {
  private readonly apiResourceUrl?: string;
  private readonly trustedOrigins: ReadonlySet<string>;

  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
    private readonly tokenVerifier: AccessTokenVerifier,
    private readonly personalTokenVerifier: PersonalTokenVerifier,
    private readonly rateLimiter: ApiTokenRateLimiter,
    private readonly appUsage: OAuthAppUsageRecorder,
    configService: ConfigService<AppConfig>,
  ) {
    const auth = configService.get('auth', { infer: true });
    this.apiResourceUrl = auth?.oauth?.apiResourceUrl;
    this.trustedOrigins = new Set([
      ...(auth?.allowedOrigins ?? []),
      // Swagger UI runs on the API's own origin.
      ...(auth?.baseUrl ? [new URL(auth.baseUrl).origin] : []),
    ]);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      // Only HTTP is served; refuse anything else rather than guess.
      throw new UnauthorizedException();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const targets = [context.getHandler(), context.getClass()];
    this.assertSupported(targets);

    const session = await this.getSession(request);
    request.session = session;
    request.user = session?.user ?? null;
    if (session) {
      request.principal = new UserPrincipal(
        session.user.id,
        session.user.email,
      );
    }

    if (this.isPublic(context)) {
      return true;
    }

    const token = readBearerToken(request);
    if (token === undefined) {
      if (session) {
        this.assertTrustedOrigin(request);
        return true;
      }
      if (this.reflector.getAllAndOverride<boolean>(OPTIONAL_KEY, targets)) {
        return true;
      }
      throw new UnauthorizedException();
    }

    if (session) {
      throw new BadRequestException(
        'Send either a session cookie or a bearer token, not both',
      );
    }

    const response = http.getResponse<Response>();
    const principal = await this.authenticateToken(
      token,
      this.reflector.get<ApiScope[] | undefined>(
        API_SCOPES_KEY,
        context.getHandler(),
      ),
      response,
    );
    await this.enforceRateLimit(principal, request.method, response);
    request.principal = principal;
    return true;
  }

  /**
   * The session cookie is `SameSite=None`, so browsers also attach it to
   * requests that other sites make. CORS hides the answer from them but does
   * not stop a request that needs no preflight, such as a POST without a body.
   * Browsers always send `Origin` with those; native apps and scripts don't.
   */
  private assertTrustedOrigin(request: Request): void {
    const { origin } = request.headers;
    if (
      origin !== undefined &&
      !READ_METHODS.has(request.method) &&
      !this.trustedOrigins.has(origin)
    ) {
      throw new ForbiddenException('This origin may not use the session');
    }
  }

  /** Limits token callers separately from the user's interactive use. */
  private async enforceRateLimit(
    principal: UserPrincipal,
    method: string,
    response: Response,
  ): Promise<void> {
    if (principal.auth.type === 'session') {
      return;
    }
    const result = await this.rateLimiter.consume(
      principal.id,
      principal.auth,
      method,
    );
    if (!result.allowed) {
      throw tooManyRequests(response, result.retryAfterSeconds);
    }
  }

  /**
   * A handler's own `@OptionalAuth()` or `@ApiScopes()` wins over
   * `@AllowAnonymous()` on its controller.
   */
  private isPublic(context: ExecutionContext): boolean {
    const handler = context.getHandler();
    if (this.reflector.get<boolean | undefined>(PUBLIC_KEY, handler)) {
      return true;
    }
    return (
      Boolean(
        this.reflector.get<boolean | undefined>(PUBLIC_KEY, context.getClass()),
      ) &&
      [OPTIONAL_KEY, API_SCOPES_KEY].every(
        (key) => this.reflector.get<unknown>(key, handler) === undefined,
      )
    );
  }

  private assertSupported(targets: Parameters<Reflector['getAll']>[1]): void {
    const unsupported = UNSUPPORTED_KEYS.find(
      (key) =>
        this.reflector.getAllAndOverride<unknown>(key, targets) !== undefined,
    );
    if (unsupported) {
      throw new InternalServerErrorException(
        `ApiAuthGuard does not enforce ${unsupported} metadata`,
      );
    }
  }

  private async authenticateToken(
    token: string,
    requiredScopes: ApiScope[] | undefined,
    response: Response,
  ): Promise<UserPrincipal> {
    if (isPersonalToken(token)) {
      return this.authenticatePersonalToken(token, requiredScopes, response);
    }

    const verified =
      token && this.apiResourceUrl
        ? await this.tokenVerifier.verify(token, this.apiResourceUrl)
        : null;
    // This API does not check DPoP proofs. Accepting a bound token as a plain
    // bearer token would let anyone who steals it use it.
    if (!verified || verified.senderConstrained) {
      throw invalidToken(response);
    }

    const scopes = assertScopes(verified.scopes, requiredScopes, response);

    const consent = await this.tokenVerifier.findConsent(
      verified.userId,
      verified.clientId,
    );
    if (!consent) {
      // The user revoked the app, or the app was disabled.
      throw invalidToken(response);
    }
    // A newer consent replaces the older one, so it can be narrower than the
    // token. Refreshing cannot fix that: the app must ask the user again.
    const withdrawn = scopes.filter((scope) => !consent.scopes.includes(scope));
    if (withdrawn.length > 0) {
      throw insufficientScope(
        response,
        scopes,
        `The user no longer grants the scopes: ${withdrawn.join(', ')}`,
      );
    }
    this.appUsage.record({
      consentId: consent.id,
      userId: verified.userId,
      clientId: verified.clientId,
    });

    return new UserPrincipal(verified.userId, consent.email, [], {
      type: 'oauth',
      clientId: verified.clientId,
      // Only what the user still grants, for checks beyond the handler's own.
      scopes: verified.scopes.filter((scope) => consent.scopes.includes(scope)),
    });
  }

  private async authenticatePersonalToken(
    token: string,
    requiredScopes: ApiScope[] | undefined,
    response: Response,
  ): Promise<UserPrincipal> {
    const verified = await this.personalTokenVerifier.verify(token);
    if (verified.status === 'rate_limited') {
      throw tooManyRequests(response, verified.retryAfterSeconds);
    }
    if (verified.status === 'invalid') {
      throw invalidToken(response);
    }

    assertScopes(verified.scopes, requiredScopes, response);
    return new UserPrincipal(verified.userId, verified.email, [], {
      type: 'pat',
      keyId: verified.keyId,
      scopes: verified.scopes,
    });
  }

  private async getSession(
    request: AuthenticatedRequest,
  ): Promise<SessionResult | null> {
    const session: unknown = await this.authService.instance.api.getSession({
      headers: fromNodeHeaders(request.headers),
    });
    return (session as SessionResult | null) ?? null;
  }
}

/**
 * The bearer token of the `Authorization` header: `undefined` when the request
 * has no bearer credential, `''` when the header is a malformed bearer value.
 * Other schemes (for example `Basic`) are not credentials this API accepts and
 * are ignored, as before.
 */
const readBearerToken = (request: Request): string | undefined => {
  const header = request.headers.authorization;
  if (!header) {
    return undefined;
  }

  const [scheme, ...rest] = header.trim().split(/\s+/);
  if (scheme.toLowerCase() !== 'bearer') {
    return undefined;
  }
  return rest.length === 1 ? rest[0] : '';
};

/**
 * Default-deny, then every scope the handler lists. Returns the handler's
 * scopes once they are all granted.
 */
const assertScopes = (
  granted: readonly string[],
  requiredScopes: ApiScope[] | undefined,
  response: Response,
): ApiScope[] => {
  if (!requiredScopes?.length) {
    throw new ForbiddenException('This endpoint does not accept access tokens');
  }

  const missing = requiredScopes.filter((scope) => !granted.includes(scope));
  if (missing.length > 0) {
    throw insufficientScope(
      response,
      requiredScopes,
      `The access token lacks the scopes: ${missing.join(', ')}`,
    );
  }
  return requiredScopes;
};

const insufficientScope = (
  response: Response,
  requiredScopes: readonly ApiScope[],
  message: string,
) => {
  response.setHeader(
    'WWW-Authenticate',
    `Bearer error="insufficient_scope", scope="${requiredScopes.join(' ')}"`,
  );
  return new ForbiddenException(message);
};

const invalidToken = (response: Response) => {
  response.setHeader('WWW-Authenticate', 'Bearer error="invalid_token"');
  return new UnauthorizedException('Invalid or expired access token');
};

/** A `429` that tells the caller when to retry. */
function tooManyRequests(
  response: Response,
  retryAfterSeconds: number,
): HttpException {
  response.setHeader('Retry-After', String(retryAfterSeconds));
  return new HttpException(
    'Too many requests for this token',
    HttpStatus.TOO_MANY_REQUESTS,
  );
}
