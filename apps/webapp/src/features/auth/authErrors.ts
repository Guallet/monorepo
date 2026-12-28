import type { TFunction } from 'i18next';

/**
 * A translated message for the error code Better Auth returns. Its own
 * messages are in English, so codes not listed here use `fallback`.
 */
export function authErrorMessage(
  t: TFunction,
  code: string,
  fallback: string,
): string {
  switch (code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return t(
        'feature.auth.errors.invalidCredentials',
        'Invalid email or password',
      );
    case 'EMAIL_NOT_VERIFIED':
      return t(
        'feature.auth.errors.emailNotVerified',
        'Verify your email before signing in.',
      );
    case 'INVALID_EMAIL':
      return t(
        'screens.register.errors.invalidEmail',
        'Please enter a valid email address.',
      );
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return t(
        'screens.register.errors.userAlreadyExists',
        'An account with this email already exists.',
      );
    case 'PASSWORD_TOO_SHORT':
      return t(
        'feature.auth.errors.passwordTooShort',
        'The password is too short.',
      );
    case 'PASSWORD_TOO_LONG':
      return t(
        'feature.auth.errors.passwordTooLong',
        'The password is too long.',
      );
    case 'INVALID_OTP':
      return t(
        'feature.auth.errors.invalidOtp',
        'Invalid code. Please try again.',
      );
    case 'OTP_EXPIRED':
      return t(
        'feature.auth.errors.otpExpired',
        'This code has expired. Request a new one.',
      );
    case 'TOO_MANY_ATTEMPTS':
      return t(
        'feature.auth.errors.tooManyAttempts',
        'Too many attempts. Request a new code.',
      );
    // From our auth package: Better Auth's rate limit has no code.
    case 'TOO_MANY_REQUESTS':
      return t(
        'feature.auth.errors.tooManyRequests',
        'Too many requests. Wait a moment and try again.',
      );
    default:
      return fallback;
  }
}
