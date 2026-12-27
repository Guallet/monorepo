import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from './api-auth.guard';
import { UserPrincipal } from './user-principal';

/**
 * The authenticated user, as set by `ApiAuthGuard` for a session or an OAuth
 * access token. Services must scope every query by `user.id`.
 *
 * More info: https://docs.nestjs.com/custom-decorators
 */
export const RequestUser = createParamDecorator(
  (data: keyof UserPrincipal | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = request.principal ?? null;

    if (!principal) {
      return null;
    }
    return data ? principal[data] : principal;
  },
);

// HOW TO USE SAMPLES
// @Get()
// findEmail(@RequestUser('email') email: string) {
//   return email;
// }

// @Get('all')
// findAll(@RequestUser() user: UserPrincipal) {
//   return user;
// }
