import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthenticatedRequest } from './api-auth.guard';

/**
 * Counts requests per user. The library's own guard counts per IP address, and
 * behind a reverse proxy that is the proxy's: every user would share one limit.
 * `ApiAuthGuard` runs first, as it is global, and sets the user.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  protected override getTracker(
    request: Pick<AuthenticatedRequest, 'ip' | 'principal'>,
  ): Promise<string> {
    return request.principal
      ? Promise.resolve(`user:${request.principal.id}`)
      : super.getTracker(request);
  }
}
