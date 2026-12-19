import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccessTokenVerifier } from './access-token.verifier';
import { ApiAuthGuard } from './api-auth.guard';

/**
 * Authentication for every API route: session cookies and OAuth access
 * tokens. `ApiAuthGuard` is the global guard; the Better Auth module's own
 * guard is disabled in `AppModule`.
 */
@Module({
  providers: [
    AccessTokenVerifier,
    { provide: APP_GUARD, useClass: ApiAuthGuard },
  ],
  exports: [AccessTokenVerifier],
})
export class ApiAuthModule {}
