import { BuildConfig } from '@/build.config';
import { createClient } from '@guallet/api-client';
import i18next from '@/i18n/i18n';

export const gualletClient = createClient({
  baseUrl: BuildConfig.BASE_API_URL,
  getLanguage: () => i18next.resolvedLanguage,
});
