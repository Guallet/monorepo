import { BuildConfig } from '@/BuildConfig';
import { authClient } from '@/auth/auth';
import { getAcceptLanguage } from '@/utils/acceptLanguage';
import { createClient } from '@guallet/api-client';

export const gualletClient = createClient({
  baseUrl: BuildConfig.BASE_API_URL,
  getLanguage: getAcceptLanguage,
  cookieHelper: {
    getCookie: () => authClient.getCookie(),
  },
});
