import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessTokenVerifier } from './access-token.verifier';
import { ApiAuthGuard } from './api-auth.guard';
import { OAuthClient } from './entities/oauth-client.entity';
import { OAuthConsent } from './entities/oauth-consent.entity';

/**
 * Authentication for every API route: session cookies and OAuth access
 * tokens. `ApiAuthGuard` is the global guard; the Better Auth module's own
 * guard is disabled in `AppModule`.
 */
@Module({
  imports: [TypeOrmModule.forFeature([OAuthClient, OAuthConsent])],
  providers: [
    AccessTokenVerifier,
    { provide: APP_GUARD, useClass: ApiAuthGuard },
  ],
  exports: [AccessTokenVerifier],
})
export class ApiAuthModule {}
