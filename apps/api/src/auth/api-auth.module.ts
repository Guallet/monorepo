import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AccessTokenVerifier } from './access-token.verifier';
import { ApiAuthGuard } from './api-auth.guard';
import { ApiTokenRateLimiter } from './api-token-rate-limiter';
import { OAuthAppUsageRecorder } from './oauth-app-usage.recorder';
import { PersonalTokenVerifier } from './personal-token.verifier';
import { WriteOnlyResponseInterceptor } from './write-only-response.interceptor';

/**
 * Authentication for every API route: session cookies, OAuth access tokens
 * and personal access tokens. `ApiAuthGuard` is the global guard; the Better
 * Auth module's own guard is disabled in `AppModule`.
 */
@Module({
  providers: [
    AccessTokenVerifier,
    PersonalTokenVerifier,
    ApiTokenRateLimiter,
    OAuthAppUsageRecorder,
    { provide: APP_GUARD, useClass: ApiAuthGuard },
    { provide: APP_INTERCEPTOR, useClass: WriteOnlyResponseInterceptor },
  ],
  exports: [AccessTokenVerifier, OAuthAppUsageRecorder],
})
export class ApiAuthModule {}
