import { OAuthAppUsageRecorder } from './oauth-app-usage.recorder';
import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import {
  AllowAnonymous,
  AuthService,
  OptionalAuth,
  Roles,
} from '@thallesp/nestjs-better-auth';
import { AppConfig } from 'src/configuration';
import { AccessTokenVerifier } from './access-token.verifier';
import { ApiAuthGuard, AuthenticatedRequest } from './api-auth.guard';
import { ApiScopes } from './api-scopes.decorator';
import type {
  ApiTokenRateLimiter,
  ApiTokenRateLimitResult,
} from './api-token-rate-limiter';
import type {
  PersonalTokenVerification,
  PersonalTokenVerifier,
} from './personal-token.verifier';
import { UserPrincipal } from './user-principal';

const API_RESOURCE = 'https://api.example.com';
const TOKEN = 'valid-token';
const PAT = 'gua_pat_valid';

class TestController {
  sessionOnly() {}

  @OptionalAuth()
  optional() {}

  @AllowAnonymous()
  anonymous() {}

  @ApiScopes('transactions:read')
  readTransactions() {}

  @ApiScopes('transactions:read', 'transactions:write')
  writeTransactions() {}
}

@ApiScopes('accounts:read')
class ScopedController {
  list() {}
}

@AllowAnonymous()
class AnonymousController {
  list() {}

  @ApiScopes('transactions:read')
  readTransactions() {}
}

class RolesController {
  @Roles(['admin'])
  list() {}
}

type Handler = keyof TestController;

describe('ApiAuthGuard', () => {
  let session: { user: { id: string; email: string } } | null;
  let tokenScopes: string[];
  let consent: { id: string; email: string; scopes: string[] } | null;
  let senderConstrained: boolean;
  let getSession: ReturnType<typeof vi.fn>;
  let verifier: {
    verify: ReturnType<typeof vi.fn>;
    findConsent: ReturnType<typeof vi.fn>;
  };
  let patResult: PersonalTokenVerification;
  let patVerifier: { verify: ReturnType<typeof vi.fn> };
  let rateLimitResult: ApiTokenRateLimitResult;
  let rateLimiter: { consume: ReturnType<typeof vi.fn> };
  let appUsage: { record: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    session = null;
    tokenScopes = ['openid', 'transactions:read', 'transactions:write'];
    consent = {
      id: 'consent-1',
      email: 'user@example.com',
      scopes: tokenScopes,
    };
    senderConstrained = false;
    getSession = vi.fn(async () => session);
    verifier = {
      verify: vi.fn(async (token: string) =>
        token === TOKEN
          ? {
              userId: 'user-1',
              clientId: 'client-1',
              scopes: tokenScopes,
              senderConstrained,
            }
          : null,
      ),
      findConsent: vi.fn(async () => consent),
    };
    patResult = {
      status: 'valid',
      keyId: 'key-1',
      userId: 'user-1',
      email: 'user@example.com',
      scopes: ['transactions:read'],
    };
    patVerifier = {
      verify: vi.fn(async (token: string) =>
        token === PAT ? patResult : { status: 'invalid' },
      ),
    };
    rateLimitResult = { allowed: true };
    rateLimiter = { consume: vi.fn(async () => rateLimitResult) };
    appUsage = { record: vi.fn() };
  });

  const createGuard = (apiResourceUrl: string | null = API_RESOURCE) =>
    new ApiAuthGuard(
      new Reflector(),
      { instance: { api: { getSession } } } as unknown as AuthService,
      verifier as unknown as AccessTokenVerifier,
      patVerifier as unknown as PersonalTokenVerifier,
      rateLimiter as unknown as ApiTokenRateLimiter,
      appUsage as unknown as OAuthAppUsageRecorder,
      {
        get: () => ({
          baseUrl: 'https://api.example.com/base',
          allowedOrigins: ['https://app.example.com'],
          oauth: { webappUrl: 'x', apiResourceUrl },
        }),
      } as unknown as ConfigService<AppConfig>,
    );

  const createContext = (
    handler: Handler | 'list',
    headers: Record<string, string> = {},
    controller: { prototype: object } = TestController,
    method = 'GET',
  ) => {
    const request = { headers, method } as unknown as AuthenticatedRequest;
    const responseHeaders: Record<string, string> = {};
    const response = {
      setHeader: (name: string, value: string) => {
        responseHeaders[name] = value;
      },
    };
    const context = {
      getType: () => 'http',
      getHandler: () =>
        (controller.prototype as Record<string, unknown>)[handler],
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ExecutionContext;
    return { request, responseHeaders, context };
  };

  const bearer = (token = TOKEN) => ({ authorization: `Bearer ${token}` });

  describe('sessions', () => {
    it('authenticates a session as before', async () => {
      session = { user: { id: 'user-1', email: 'user@example.com' } };
      const { request, context } = createContext('sessionOnly');

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(request.session).toBe(session);
      expect(request.principal).toEqual(
        new UserPrincipal('user-1', 'user@example.com'),
      );
      expect(request.principal?.auth).toEqual({ type: 'session' });
    });

    describe('the origin of a session request', () => {
      const send = (method: string, headers: Record<string, string>) => {
        session = { user: { id: 'user-1', email: 'user@example.com' } };
        const { context } = createContext(
          'sessionOnly',
          headers,
          TestController,
          method,
        );
        return createGuard().canActivate(context);
      };

      it.each(['https://evil.example.com', 'null'])(
        'refuses a write from %s',
        async (origin) => {
          await expect(send('POST', { origin })).rejects.toThrow(
            ForbiddenException,
          );
        },
      );

      it.each([
        ['the webapp', { origin: 'https://app.example.com' }],
        ['the API itself', { origin: 'https://api.example.com' }],
        ['a native app', {}],
      ] as [string, Record<string, string>][])(
        'accepts a write from %s',
        async (_name, headers) => {
          await expect(send('POST', headers)).resolves.toBe(true);
        },
      );

      it('does not check reads, which CORS protects', async () => {
        await expect(
          send('GET', { origin: 'https://evil.example.com' }),
        ).resolves.toBe(true);
      });
    });

    it('accepts a session on an endpoint that also takes tokens', async () => {
      session = { user: { id: 'user-1', email: 'user@example.com' } };
      const { context } = createContext('readTransactions');

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(verifier.verify).not.toHaveBeenCalled();
    });

    it('rejects a request without credentials', async () => {
      const { context } = createContext('sessionOnly');

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('lets anonymous calls through optional routes', async () => {
      const { request, context } = createContext('optional');

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(request.principal).toBeUndefined();
    });

    it('ignores authorization schemes other than bearer', async () => {
      const { context } = createContext('readTransactions', {
        authorization: 'Basic dXNlcjpwYXNz',
      });

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(verifier.verify).not.toHaveBeenCalled();
    });

    it('opens every plain handler of an anonymous controller', async () => {
      const { context } = createContext('list', {}, AnonymousController);

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
    });

    it('protects a scoped handler of an anonymous controller', async () => {
      const { context } = createContext(
        'readTransactions',
        {},
        AnonymousController,
      );

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('refuses routes with role metadata, which it does not enforce', async () => {
      session = { user: { id: 'user-1', email: 'user@example.com' } };
      const { context } = createContext('list', {}, RolesController);

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('refuses non-HTTP contexts', async () => {
      const { context } = createContext('sessionOnly');
      const rpc = { ...context, getType: () => 'rpc' } as ExecutionContext;

      await expect(createGuard().canActivate(rpc)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('access tokens', () => {
    it('authenticates a token with the required scope', async () => {
      const { request, context } = createContext('readTransactions', bearer());

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(verifier.verify).toHaveBeenCalledWith(TOKEN, API_RESOURCE);
      expect(verifier.findConsent).toHaveBeenCalledWith('user-1', 'client-1');
      expect(appUsage.record).toHaveBeenCalledWith({
        consentId: 'consent-1',
        userId: 'user-1',
        clientId: 'client-1',
      });
      expect(request.session).toBeNull();
      expect(request.principal).toMatchObject({
        id: 'user-1',
        email: 'user@example.com',
        auth: {
          type: 'oauth',
          clientId: 'client-1',
          scopes: tokenScopes,
        },
      });
    });

    it('accepts a lowercase scheme', async () => {
      const { context } = createContext('readTransactions', {
        authorization: `bearer ${TOKEN}`,
      });

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
    });

    it('requires every scope listed on the handler', async () => {
      tokenScopes = ['transactions:read'];
      const { responseHeaders, context } = createContext(
        'writeTransactions',
        bearer(),
      );

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
      expect(responseHeaders['WWW-Authenticate']).toBe(
        'Bearer error="insufficient_scope", scope="transactions:read transactions:write"',
      );
      expect(verifier.findConsent).not.toHaveBeenCalled();
    });

    it('refuses tokens on endpoints that did not opt in', async () => {
      const { context } = createContext('sessionOnly', bearer());

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
      expect(verifier.findConsent).not.toHaveBeenCalled();
    });

    it('refuses tokens on optional routes that did not opt in', async () => {
      const { context } = createContext('optional', bearer());

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('does not open handlers through a controller-level decorator', async () => {
      tokenScopes = ['accounts:read'];
      const { context } = createContext('list', bearer(), ScopedController);

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('ignores tokens on anonymous routes', async () => {
      const { request, context } = createContext('anonymous', bearer('bad'));

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(verifier.verify).not.toHaveBeenCalled();
      expect(request.principal).toBeUndefined();
    });

    it('rejects an invalid token with a bearer challenge', async () => {
      const { responseHeaders, context } = createContext(
        'readTransactions',
        bearer('bad'),
      );

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(responseHeaders['WWW-Authenticate']).toBe(
        'Bearer error="invalid_token"',
      );
    });

    it('rejects an invalid token before revealing whether the endpoint takes tokens', async () => {
      const { context } = createContext('sessionOnly', bearer('bad'));

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it.each([
      ['an empty bearer value', { authorization: 'Bearer' }],
      ['several values', { authorization: `Bearer ${TOKEN} extra` }],
    ])('rejects %s', async (_name, headers) => {
      const { context } = createContext('readTransactions', headers);

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(verifier.verify).not.toHaveBeenCalled();
    });

    it('rejects a token whose consent was revoked', async () => {
      consent = null;
      const { request, context } = createContext('readTransactions', bearer());

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(request.principal).toBeUndefined();
      expect(appUsage.record).not.toHaveBeenCalled();
    });

    it('answers insufficient scope when a newer consent is narrower', async () => {
      consent = {
        id: 'consent-1',
        email: 'user@example.com',
        scopes: ['accounts:read'],
      };
      const { responseHeaders, context } = createContext(
        'readTransactions',
        bearer(),
      );

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
      expect(responseHeaders['WWW-Authenticate']).toBe(
        'Bearer error="insufficient_scope", scope="transactions:read"',
      );
    });

    it('rejects a DPoP-bound token sent as a plain bearer token', async () => {
      senderConstrained = true;
      const { context } = createContext('readTransactions', bearer());

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(verifier.findConsent).not.toHaveBeenCalled();
    });

    it('rejects tokens when the API resource is not configured', async () => {
      const { context } = createContext('readTransactions', bearer());

      await expect(createGuard(null).canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(verifier.verify).not.toHaveBeenCalled();
    });

    it('rejects a session cookie and a token together', async () => {
      session = { user: { id: 'user-1', email: 'user@example.com' } };
      const { context } = createContext('readTransactions', bearer());

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        BadRequestException,
      );
      expect(verifier.verify).not.toHaveBeenCalled();
    });
  });
  describe('personal access tokens', () => {
    it('authenticates a token with the required scope', async () => {
      const { request, context } = createContext(
        'readTransactions',
        bearer(PAT),
      );

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(patVerifier.verify).toHaveBeenCalledWith(PAT);
      expect(verifier.verify).not.toHaveBeenCalled();
      // Personal tokens keep their own `lastRequest`.
      expect(appUsage.record).not.toHaveBeenCalled();
      expect(request.principal).toMatchObject({
        id: 'user-1',
        email: 'user@example.com',
        auth: { type: 'pat', keyId: 'key-1', scopes: ['transactions:read'] },
      });
    });

    it('works without the OAuth provider', async () => {
      const { context } = createContext('readTransactions', bearer(PAT));

      await expect(createGuard(null).canActivate(context)).resolves.toBe(true);
    });

    it('refuses tokens on endpoints that did not opt in', async () => {
      const { context } = createContext('sessionOnly', bearer(PAT));

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('requires every scope listed on the handler', async () => {
      const { responseHeaders, context } = createContext(
        'writeTransactions',
        bearer(PAT),
      );

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
      expect(responseHeaders['WWW-Authenticate']).toContain(
        'insufficient_scope',
      );
    });

    it('rejects an invalid, expired or revoked token', async () => {
      const { responseHeaders, context } = createContext(
        'readTransactions',
        bearer('gua_pat_unknown'),
      );

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(responseHeaders['WWW-Authenticate']).toBe(
        'Bearer error="invalid_token"',
      );
    });

    it('answers 429 with Retry-After when the token is rate limited', async () => {
      patResult = { status: 'rate_limited', retryAfterSeconds: 12 };
      const { responseHeaders, context } = createContext(
        'readTransactions',
        bearer(PAT),
      );

      const error: unknown = await createGuard()
        .canActivate(context)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
      expect(responseHeaders['Retry-After']).toBe('12');
    });

    it('rejects a session cookie and a token together', async () => {
      session = { user: { id: 'user-1', email: 'user@example.com' } };
      const { context } = createContext('readTransactions', bearer(PAT));

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        BadRequestException,
      );
      expect(patVerifier.verify).not.toHaveBeenCalled();
    });
  });

  describe('token rate limits', () => {
    it('counts an OAuth request against its app and user', async () => {
      const { context } = createContext('readTransactions', bearer());

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(rateLimiter.consume).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({ type: 'oauth', clientId: 'client-1' }),
        'GET',
      );
    });

    it('counts a personal token request against its key', async () => {
      patResult = {
        status: 'valid',
        keyId: 'key-1',
        userId: 'user-1',
        email: 'user@example.com',
        scopes: ['transactions:read', 'transactions:write'],
      };
      const { context } = createContext(
        'writeTransactions',
        bearer(PAT),
        TestController,
        'POST',
      );

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(rateLimiter.consume).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({ type: 'pat', keyId: 'key-1' }),
        'POST',
      );
    });

    it('answers 429 with Retry-After over the limit', async () => {
      rateLimitResult = { allowed: false, retryAfterSeconds: 30 };
      const { request, responseHeaders, context } = createContext(
        'readTransactions',
        bearer(),
      );

      const error: unknown = await createGuard()
        .canActivate(context)
        .catch((e: unknown) => e);
      expect((error as HttpException).getStatus()).toBe(429);
      expect(responseHeaders['Retry-After']).toBe('30');
      expect(request.principal).toBeUndefined();
    });

    it('does not count sessions', async () => {
      session = { user: { id: 'user-1', email: 'user@example.com' } };
      const { context } = createContext('readTransactions');

      await expect(createGuard().canActivate(context)).resolves.toBe(true);
      expect(rateLimiter.consume).not.toHaveBeenCalled();
    });

    it('does not count refused tokens', async () => {
      const { context } = createContext('sessionOnly', bearer());

      await expect(createGuard().canActivate(context)).rejects.toThrow(
        ForbiddenException,
      );
      const invalid = createContext('readTransactions', bearer('bad-token'));
      await expect(createGuard().canActivate(invalid.context)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(rateLimiter.consume).not.toHaveBeenCalled();
    });
  });
});
