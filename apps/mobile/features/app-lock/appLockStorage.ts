import AsyncStorage from '@react-native-async-storage/async-storage';
import { storageAdapter } from '@better-auth/expo/client';
import * as SecureStore from 'expo-secure-store';
import { authStoragePrefix } from '@/auth/authStoragePrefix';

const appLockKey = 'guallet.app-lock';

export async function loadAppLock(): Promise<boolean> {
  return (await SecureStore.getItemAsync(appLockKey)) === 'on';
}

export async function persistAppLock(isEnabled: boolean): Promise<void> {
  if (isEnabled) await SecureStore.setItemAsync(appLockKey, 'on');
  else await SecureStore.deleteItemAsync(appLockKey);
}

/** Remove everything the app keeps on the device. */
export async function clearAppData(): Promise<void> {
  // Better Auth can split a value over several keys. Its own adapter clears
  // them all, and an empty object is what it stores itself after a sign-out.
  const authStorage = storageAdapter(SecureStore);
  for (const name of ['cookie', 'session_data']) {
    const key = `${authStoragePrefix}_${name}`;
    await authStorage.setItemAsync(key, '{}');
    // It only logs a failed write, and the session would open unlocked.
    if ((await SecureStore.getItemAsync(key)) !== '{}') {
      throw new Error(`Could not clear ${key}`);
    }
  }
  await AsyncStorage.clear();
  // The last one, so that the app stays locked when something above fails.
  await persistAppLock(false);
}
