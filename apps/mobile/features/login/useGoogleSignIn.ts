import { authClient } from '@/auth/auth';
import { useAuth } from '@/auth/useAuth';
import { useAlert } from '@guallet/luna-mobile';
import { useState } from 'react';

const CALLBACK_URL = 'guallet://login/callback';
const NOT_FINISHED = 'Google did not finish the sign-in. Please try again.';
const NOT_CHECKED =
  'We could not check your sign-in. Check your connection and try again.';

/** Google makes the account on the first sign-in, so sign-up uses it as well. */
export function useGoogleSignIn() {
  const { loginWithProvider } = useAuth();
  const showAlert = useAlert();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const signInWithGoogle = async () => {
    setIsGoogleLoading(true);
    const message = await getSignInProblem(loginWithProvider);
    setIsGoogleLoading(false);
    if (message) showAlert({ title: 'Could not sign in', message });
  };

  return { signInWithGoogle, isGoogleLoading };
}

/** Signs in, and says what went wrong or null. */
async function getSignInProblem(
  loginWithProvider: ReturnType<typeof useAuth>['loginWithProvider'],
): Promise<string | null> {
  const result = await loginWithProvider('google', CALLBACK_URL, CALLBACK_URL);
  if (!result.success) return result.error?.message ?? NOT_FINISHED;

  // The Expo client also reports success when the browser closes without a
  // session, because Google refused it or the user closed it.
  try {
    const { data: session, error } = await authClient.getSession();
    if (error) return NOT_CHECKED;
    return session ? null : NOT_FINISHED;
  } catch {
    return NOT_CHECKED;
  }
}
