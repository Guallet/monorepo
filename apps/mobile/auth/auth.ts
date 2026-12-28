import { expoClient } from '@better-auth/expo/client';
import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { BuildConfig } from '@/BuildConfig';

export const authClient = createAuthClient({
  baseURL: BuildConfig.BASE_API_URL,
  basePath: '/auth',
  fetchOptions: {
    // Android doesn't send it by itself. The API uses it for emails.
    onRequest: (context) => {
      const languageTag = getLocales()[0]?.languageTag;
      if (languageTag) {
        context.headers.set('Accept-Language', languageTag);
      }
    },
  },
  plugins: [
    expoClient({
      scheme: 'guallet',
      storagePrefix: 'guallet',
      storage: SecureStore,
    }),
    emailOTPClient(),
  ],
});
