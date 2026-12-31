/** What to tell the user, and whether they should sign in instead. */
export function registrationError(code: string | undefined): {
  message: string;
  hasAccount: boolean;
} {
  switch (code) {
    case 'USER_ALREADY_EXISTS':
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
      return {
        message:
          'You already have an account with this email. Sign in instead.',
        hasAccount: true,
      };
    case 'INVALID_EMAIL':
      return { message: 'Enter a valid email address.', hasAccount: false };
    case 'TOO_MANY_REQUESTS':
      return {
        message: 'Too many attempts. Wait a moment and try again.',
        hasAccount: false,
      };
    default:
      return {
        message:
          'We could not create your account. Check your connection and try again.',
        hasAccount: false,
      };
  }
}
