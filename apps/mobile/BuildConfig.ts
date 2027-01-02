export const BuildConfig = {
  BASE_API_URL: process.env.EXPO_PUBLIC_API_URL ?? '',
  WEBAPP_URL: process.env.EXPO_PUBLIC_WEBAPP_URL ?? '',
} as const;
