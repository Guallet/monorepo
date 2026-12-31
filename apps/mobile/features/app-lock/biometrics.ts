import * as LocalAuthentication from 'expo-local-authentication';

export type BiometricAvailability =
  | 'available'
  | 'not-enrolled'
  | 'not-allowed'
  | 'none';

export async function getBiometricAvailability(): Promise<BiometricAvailability> {
  if (!(await LocalAuthentication.hasHardwareAsync())) {
    // iOS also answers this when the user refused Face ID for the app, but
    // still says what the device has.
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    return types.length > 0 ? 'not-allowed' : 'none';
  }
  if (!(await LocalAuthentication.isEnrolledAsync())) return 'not-enrolled';
  return 'available';
}

/** Returns why it failed, or null when the user is verified. */
async function authenticate(
  options: LocalAuthentication.LocalAuthenticationOptions,
): Promise<string | null> {
  try {
    const result = await LocalAuthentication.authenticateAsync(options);
    if (result.success) return null;
    switch (result.error) {
      case 'user_cancel':
      case 'app_cancel':
      case 'system_cancel':
        return 'The check was cancelled.';
      case 'lockout':
        return 'Too many attempts. Unlock your device with its passcode first.';
      case 'not_enrolled':
      case 'not_available':
      case 'passcode_not_set':
        return 'Your face, fingerprint or passcode isn’t available. Check in the device settings that it is set up, and that Guallet may use it.';
      default:
        return 'We could not verify that it is you.';
    }
  } catch {
    return 'We could not verify that it is you.';
  }
}

/** The passcode of the device works as well, for wet fingers or a face mask. */
export const unlockWithBiometrics = () =>
  authenticate({ promptMessage: 'Unlock Guallet' });

/** Only a face or fingerprint: it proves that they work before relying on it. */
export const confirmBiometrics = () =>
  authenticate({
    cancelLabel: 'Cancel',
    disableDeviceFallback: true,
    promptMessage: 'Confirm it is you',
  });
