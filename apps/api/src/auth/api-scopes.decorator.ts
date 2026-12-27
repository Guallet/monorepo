import { applyDecorators, SetMetadata } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiSecurity,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { ApiScope } from './api-scopes';

export const API_SCOPES_KEY = 'guallet:api-scopes';

/** Name of the OAuth 2.0 security scheme in the OpenAPI document. */
export const OAUTH2_SECURITY_SCHEME = 'oauth2';

/** Name of the personal access token security scheme in the OpenAPI document. */
export const PERSONAL_TOKEN_SECURITY_SCHEME = 'personal-token';

/**
 * Lets external apps and scripts call this endpoint with an OAuth access token
 * or a personal access token that holds every listed scope. Endpoints without
 * it only accept a session.
 *
 * Apply it to handlers, not controllers, so each endpoint is opened on
 * purpose. Never apply it to endpoints that manage authentication, OAuth
 * clients, consents, credentials, or the account itself.
 */
export const ApiScopes = (...scopes: [ApiScope, ...ApiScope[]]) =>
  applyDecorators(
    SetMetadata(API_SCOPES_KEY, scopes),
    ApiSecurity(OAUTH2_SECURITY_SCHEME, scopes),
    // OpenAPI 3.0 allows scopes only on OAuth schemes: the description of
    // this scheme says a personal token needs the same scopes.
    ApiSecurity(PERSONAL_TOKEN_SECURITY_SCHEME),
    ApiUnauthorizedResponse({
      description: 'No session, or an invalid or expired token',
    }),
    ApiForbiddenResponse({
      description:
        'The token lacks a scope. WWW-Authenticate names the scopes needed.',
    }),
    ApiTooManyRequestsResponse({
      description: 'The token is over its rate limit. See Retry-After.',
    }),
  );
