// Test stand-in for @thallesp/nestjs-better-auth, wired in vitest.config.ts.
// The real module loads Better Auth's ESM runtime; specs inject their own
// fake `instance`, so only the class is needed.
import { SetMetadata } from '@nestjs/common';

export class AuthService {}

// Same metadata keys as the real decorators, which ApiAuthGuard reads.
export const AllowAnonymous = () => SetMetadata('PUBLIC', true);
export const OptionalAuth = () => SetMetadata('OPTIONAL', true);
export const Roles = (roles) => SetMetadata('ROLES', roles);
