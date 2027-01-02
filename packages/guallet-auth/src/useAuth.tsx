import React, { useContext, useEffect, useMemo, useCallback } from 'react';
import { AuthContext, AuthResult, ExternalAuthProvider } from './AuthContext';
import type { createGualletAuthClient } from './auth';

type BetterAuthClient = ReturnType<typeof createGualletAuthClient>;

/** Better Auth gives no code when it refuses a request for its rate limit. */
function getErrorCode(
  error: { code?: string; status: number },
  fallback: string,
): string {
  if (error.status === 429) return 'TOO_MANY_REQUESTS';
  return error.code ?? fallback;
}

export const useAuth = () => {
  return useContext(AuthContext);
};

interface AuthProviderProps {
  children: React.ReactNode;
  authClient: BetterAuthClient;
  onUserChange?: (userId: string | null) => void;
}

export function AuthProvider({
  children,
  authClient,
  onUserChange,
}: Readonly<AuthProviderProps>) {
  const { data: session, isPending, refetch } = authClient.useSession();

  // Derive isAuthenticated directly from session so it's always in sync with
  // isPending — avoids the one-render lag that caused the callback page to
  // redirect to login before the session was reflected in state.
  const isAuthenticated = !isPending && session?.user?.id !== undefined;

  useEffect(() => {
    if (onUserChange) {
      onUserChange(session?.user?.id ?? null);
    }
  }, [session, onUserChange]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      try {
        const { data, error } = await authClient.signIn.email({
          email,
          password,
        });

        if (data) {
          console.log('Login successful', { userId: data.user?.id });
          // Refresh session to update isAuthenticated state
          await refetch();
        }

        if (error) {
          return {
            success: false,
            error: {
              code: getErrorCode(error, 'login_error'),
              message: error.message || 'Login failed',
            },
          };
        }

        return { success: true, error: null };
      } catch (error: any) {
        return {
          success: false,
          error: {
            code: 'unexpected_error',
            message: error.message || 'An unexpected error occurred',
          },
        };
      }
    },
    [authClient, refetch],
  );

  const createAccount = useCallback(
    async ({
      name,
      email,
      password,
    }: {
      email: string;
      password: string;
      name: string;
    }): Promise<AuthResult> => {
      try {
        const { error } = await authClient.signUp.email({
          email,
          password,
          name,
        });

        if (error) {
          return {
            success: false,
            error: {
              code: getErrorCode(error, 'signup_error'),
              message: error.message || 'Signup failed',
            },
          };
        }

        // Refresh session to update isAuthenticated state (in case of auto-signin)
        await refetch();
        return { success: true, error: null };
      } catch (error: any) {
        return {
          success: false,
          error: {
            code: 'unexpected_error',
            message: error.message || 'An unexpected error occurred',
          },
        };
      }
    },
    [authClient, refetch],
  );

  const loginWithProvider = useCallback(
    async (
      provider: ExternalAuthProvider,
      redirectUrl: string,
      errorRedirectUrl?: string,
    ): Promise<AuthResult> => {
      try {
        const { data, error } = await authClient.signIn.social({
          provider: provider,
          callbackURL: redirectUrl,
          errorCallbackURL: errorRedirectUrl,
        });
        if (error) {
          return {
            success: false,
            error: {
              code: getErrorCode(error, 'oauth_error'),
              message: error.message || 'OAuth login failed',
            },
          };
        } else {
          console.log('OAuth login initiated', { provider, data });
          // The Expo client resolves only after the browser callback has
          // returned and the native Better Auth cookie has been persisted.
          await refetch();
          return { success: true, error: null };
        }
      } catch (error: any) {
        return {
          success: false,
          error: {
            code: 'oauth_error',
            message: error.message || 'OAuth login failed',
          },
        };
      }
    },
    [authClient, refetch],
  );

  const getOtpCode = useCallback(
    async (email: string): Promise<AuthResult> => {
      try {
        const { error } = await authClient.emailOtp.sendVerificationOtp({
          email,
          type: 'sign-in',
        });
        if (error) {
          return {
            success: false,
            error: {
              code: getErrorCode(error, 'otp_error'),
              message: error.message || 'Failed to send OTP',
            },
          };
        }
        return { success: true, error: null };
      } catch (error: any) {
        return {
          success: false,
          error: {
            code: 'otp_error',
            message: error.message || 'Failed to send OTP',
          },
        };
      }
    },
    [authClient],
  );

  const verifyOtpCode = useCallback(
    async (email: string, code: string): Promise<AuthResult> => {
      try {
        const { error } = await authClient.signIn.emailOtp({
          email,
          otp: code,
        });
        if (error) {
          return {
            success: false,
            error: {
              code: getErrorCode(error, 'otp_verification_error'),
              message: error.message || 'Failed to verify OTP',
            },
          };
        }

        // Refresh session to update isAuthenticated state
        await refetch();
        return { success: true, error: null };
      } catch (error: any) {
        return {
          success: false,
          error: {
            code: 'otp_verification_error',
            message: error.message || 'Failed to verify OTP',
          },
        };
      }
    },
    [authClient, refetch],
  );

  const resetPassword = useCallback(
    async (email: string, redirectUrl: string): Promise<AuthResult> => {
      try {
        const { error } = await authClient.$fetch('/request-password-reset', {
          method: 'POST',
          body: {
            email,
            redirectTo: redirectUrl,
          },
        });
        if (error) {
          return {
            success: false,
            error: {
              code: getErrorCode(error, 'password_reset_request_error'),
              message: error.message || 'Failed to send password reset email',
            },
          };
        }
        return { success: true, error: null };
      } catch (error: any) {
        return {
          success: false,
          error: {
            code: 'password_reset_request_error',
            message: error.message || 'Failed to send password reset email',
          },
        };
      }
    },
    [authClient],
  );

  const confirmPasswordReset = useCallback(
    async (newPassword: string, token: string): Promise<AuthResult> => {
      try {
        const { error } = await authClient.resetPassword({
          newPassword,
          token,
        });
        if (error) {
          return {
            success: false,
            error: {
              code: getErrorCode(error, 'password_reset_error'),
              message: error.message || 'Failed to reset password',
            },
          };
        }
        return { success: true, error: null };
      } catch (error: any) {
        return {
          success: false,
          error: {
            code: 'password_reset_error',
            message: error.message || 'Failed to reset password',
          },
        };
      }
    },
    [authClient],
  );

  const requestEmailChange = useCallback(
    async (newEmail: string, callbackURL: string): Promise<AuthResult> => {
      try {
        const { error } = await authClient.changeEmail({
          newEmail,
          callbackURL,
        });
        if (!error) return { success: true, error: null };
        return {
          success: false,
          error: {
            code: getErrorCode(error, 'email_change_error'),
            message: error.message || 'Failed to request email change',
          },
        };
      } catch (error) {
        return {
          success: false,
          error: {
            code: 'email_change_error',
            message:
              error instanceof Error
                ? error.message
                : 'Failed to request email change',
          },
        };
      }
    },
    [authClient],
  );

  const logout = useCallback(async (): Promise<AuthResult> => {
    try {
      await authClient.signOut();
      // Refresh session to update isAuthenticated state
      await refetch();
      return { success: true, error: null };
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: 'logout_error',
          message: error.message || 'Logout failed',
        },
      };
    }
  }, [authClient, refetch]);

  const memoizedState = useMemo(
    () => ({
      isLoading: isPending,
      isAuthenticated,
      userId: session?.user?.id ?? null,

      login,
      createAccount,
      loginWithProvider,
      logout,
      getOtpCode,
      verifyOtpCode,
      requestEmailChange,
      resetPassword,
      confirmPasswordReset,
    }),
    [
      isPending,
      isAuthenticated,
      session,
      login,
      createAccount,
      loginWithProvider,
      logout,
      getOtpCode,
      verifyOtpCode,
      requestEmailChange,
      resetPassword,
      confirmPasswordReset,
    ],
  );

  return (
    <AuthContext.Provider value={memoizedState}>
      {children}
    </AuthContext.Provider>
  );
}
