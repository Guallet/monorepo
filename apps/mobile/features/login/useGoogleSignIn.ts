import { useAuth } from '@/auth/useAuth';
import { useAlert } from '@guallet/luna-mobile';
import { useState } from 'react';

/** Google makes the account on the first sign-in, so sign-up uses it as well. */
export function useGoogleSignIn() {
  const { loginWithProvider } = useAuth();
  const showAlert = useAlert();
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const signInWithGoogle = async () => {
    setIsGoogleLoading(true);
    const result = await loginWithProvider(
      'google',
      'guallet://login/callback',
    );
    setIsGoogleLoading(false);

    if (result.success) return;
    showAlert({
      title: 'Could not sign in',
      message: result.error?.message ?? 'Please try again in a moment.',
    });
  };

  return { signInWithGoogle, isGoogleLoading };
}
