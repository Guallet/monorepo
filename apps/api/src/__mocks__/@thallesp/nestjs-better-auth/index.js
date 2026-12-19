// Test stand-in for @thallesp/nestjs-better-auth, wired in vitest.config.ts.
// The real module loads Better Auth's ESM runtime; specs inject their own
// fake `instance`, so only the class is needed.
export class AuthService {}
