import { authClient } from '@/auth/auth';
import { useAuth } from '@/auth/useAuth';
import { useRef, useState } from 'react';

const CALLBACK_URL = 'guallet://login/callback';
// The Expo client doesn't say why. One reason is an account with a password and
// an email address that was never verified, where trying again doesn't help.
const NOT_FINISHED =
  'Google did not finish the sign-in. Please try again, or sign in with your password if you have one.';
const NOT_CHECKED =
  'We could not check your sign-in. Check your connection and try again.';

/** Google makes the account on the first sign-in, so sign-up uses it as well. */
export function useGoogleSignIn() {
  const { loginWithProvider } = useAuth();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  // For the screen to show. iOS can drop an alert that opens while the loading
  // overlay closes.
  const [googleError, setGoogleError] = useState<string | null>(null);

  const inFlight = useRef(false);
  const signInWithGoogle = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setGoogleError(null);
    setIsGoogleLoading(true);
    try {
      setGoogleError(await getSignInProblem(loginWithProvider));
    } catch {
      setGoogleError(NOT_FINISHED);
    } finally {
      inFlight.current = false;
      setIsGoogleLoading(false);
    }
  };

  return { signInWithGoogle, isGoogleLoading, googleError };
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
