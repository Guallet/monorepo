import { ImportJobMonitor } from '@/features/importer/ImportJobMonitor';
import { useNavigationScreenOptions } from '@/hooks/navigation-screen-options';
import { useSaveInitialLanguage } from '@guallet/api-react';
import { useLocales } from 'expo-localization';
import { Stack } from 'expo-router/stack';

export const unstable_settings = { anchor: '(tabs)' };

export default function ProtectedLayout() {
  const screenOptions = useNavigationScreenOptions();
  const locales = useLocales();
  useSaveInitialLanguage(locales.map(({ languageTag }) => languageTag));
  return (
    <>
      <ImportJobMonitor />
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="saving-goals" options={{ headerShown: false }} />
        <Stack.Screen name="institutions" options={{ headerShown: false }} />
        <Stack.Screen
          name="bank-connections"
          options={{ headerShown: false }}
        />
        <Stack.Screen name="categories" options={{ headerShown: false }} />
        <Stack.Screen name="assistant" options={{ headerShown: false }} />
        <Stack.Screen name="ai-settings" options={{ headerShown: false }} />
        <Stack.Screen name="recurring" options={{ headerShown: false }} />
        <Stack.Screen name="accounts" options={{ headerShown: false }} />
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="transactions" options={{ headerShown: false }} />
        <Stack.Screen name="export" options={{ headerShown: false }} />
        <Stack.Screen name="profile" options={{ headerShown: false }} />
        <Stack.Screen name="importer" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
