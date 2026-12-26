import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessTokenVerifier } from './access-token.verifier';
import { ApiAuthGuard } from './api-auth.guard';
import { OAuthClient } from './entities/oauth-client.entity';
import { OAuthConsent } from './entities/oauth-consent.entity';
import { PersonalTokenVerifier } from './personal-token.verifier';

/**
 * Authentication for every API route: session cookies, OAuth access tokens
 * and personal access tokens. `ApiAuthGuard` is the global guard; the Better
 * Auth module's own guard is disabled in `AppModule`.
 */
@Module({
  imports: [TypeOrmModule.forFeature([OAuthClient, OAuthConsent])],
  providers: [
    AccessTokenVerifier,
    PersonalTokenVerifier,
    { provide: APP_GUARD, useClass: ApiAuthGuard },
  ],
  exports: [AccessTokenVerifier],
})
export class ApiAuthModule {}
