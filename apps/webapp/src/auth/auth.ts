import { createBetterAuthClient } from '@guallet/auth';
import i18next from '@/i18n/i18n';

export const authClient = createBetterAuthClient({
  baseURL: import.meta.env.VITE_API_URL,
  basePath: '/auth',
  // The language picked in the app can differ from the browser's.
  getLanguage: () => i18next.resolvedLanguage,
});
