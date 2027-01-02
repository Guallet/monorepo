import { expoClient } from '@better-auth/expo/client';
import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { BuildConfig } from '@/BuildConfig';
import { authStoragePrefix } from './authStoragePrefix';
import { sessionStorage } from './sessionStorage';
import { getAcceptLanguage } from '@/utils/acceptLanguage';

export const authClient = createAuthClient({
  baseURL: BuildConfig.BASE_API_URL,
  basePath: '/auth',
  fetchOptions: {
    // Android doesn't send it by itself. The API uses it for emails.
    onRequest: (context) => {
      const acceptLanguage = getAcceptLanguage();
      if (acceptLanguage) {
        context.headers.set('Accept-Language', acceptLanguage);
      }
    },
  },
  plugins: [
    expoClient({
      scheme: 'guallet',
      storagePrefix: authStoragePrefix,
      storage: sessionStorage,
    }),
    emailOTPClient(),
  ],
});
