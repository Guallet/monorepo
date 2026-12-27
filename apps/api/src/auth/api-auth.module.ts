import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/features/users/entities/user.entity';
import { AccessTokenVerifier } from './access-token.verifier';
import { ApiAuthGuard } from './api-auth.guard';
import { ApiTokenRateLimiter } from './api-token-rate-limiter';
import { ApiKey } from './entities/api-key.entity';
import { OAuthAppUsage } from './entities/oauth-app-usage.entity';
import { OAuthClient } from './entities/oauth-client.entity';
import { OAuthConsent } from './entities/oauth-consent.entity';
import { InsufficientScopeFilter } from './insufficient-scope.filter';
import { OAuthAppUsageRecorder } from './oauth-app-usage.recorder';
import { PersonalTokenVerifier } from './personal-token.verifier';
import { WriteOnlyResponseInterceptor } from './write-only-response.interceptor';

/**
 * Authentication for every API route: session cookies, OAuth access tokens
 * and personal access tokens. `ApiAuthGuard` is the global guard; the Better
 * Auth module's own guard is disabled in `AppModule`.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ApiKey,
      OAuthAppUsage,
      OAuthClient,
      OAuthConsent,
      User,
    ]),
  ],
  providers: [
    AccessTokenVerifier,
    PersonalTokenVerifier,
    ApiTokenRateLimiter,
    OAuthAppUsageRecorder,
    { provide: APP_GUARD, useClass: ApiAuthGuard },
    { provide: APP_FILTER, useClass: InsufficientScopeFilter },
    { provide: APP_INTERCEPTOR, useClass: WriteOnlyResponseInterceptor },
  ],
  exports: [AccessTokenVerifier, OAuthAppUsageRecorder],
})
export class ApiAuthModule {}
