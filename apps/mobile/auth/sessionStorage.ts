import type { expoClient } from '@better-auth/expo/client';
import * as SecureStore from 'expo-secure-store';

let isSealed = false;

/**
 * While sealed, Better Auth can't store a session: an answer that arrives late
 * would bring back the one that was just removed.
 */
export function sealSessionStorage(sealed: boolean): void {
  isSealed = sealed;
}

/** Where Better Auth keeps the session. */
export const sessionStorage: Parameters<typeof expoClient>[0]['storage'] = {
  getItem: SecureStore.getItem,
  getItemAsync: SecureStore.getItemAsync,
  setItem: (key, value) => {
    if (!isSealed) SecureStore.setItem(key, value);
  },
  setItemAsync: async (key, value) => {
    if (!isSealed) await SecureStore.setItemAsync(key, value);
  },
};
