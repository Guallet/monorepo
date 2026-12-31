import { authClient } from '@/auth/auth';
import { useAuth } from '@/auth/useAuth';
import { useAlert } from '@guallet/luna-mobile';
import { useState } from 'react';

const CALLBACK_URL = 'guallet://login/callback';

/** Google makes the account on the first sign-in, so sign-up uses it as well. */
export function useGoogleSignIn() {
  const { loginWithProvider } = useAuth();
  const showAlert = useAlert();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const signInWithGoogle = async () => {
    setIsGoogleLoading(true);
    const result = await loginWithProvider(
      'google',
      CALLBACK_URL,
      CALLBACK_URL,
    );
    // The Expo client also reports success when the browser closes without a
    // session, because Google refused it or the user closed it.
    const { data: session } = result.success
      ? await authClient.getSession()
      : { data: null };
    setIsGoogleLoading(false);

    if (session) return;
    showAlert({
      title: 'Could not sign in',
      message:
        result.error?.message ??
        'Google did not finish the sign-in. Please try again.',
    });
  };

  return { signInWithGoogle, isGoogleLoading };
}
