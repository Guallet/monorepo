import { AuthIntro } from '@/features/login/components/AuthLayout';
import {
  Button,
  ModalLoaderOverlay,
  Stack,
  useAlert,
  useTheme,
} from '@guallet/luna-mobile';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppLock } from './AppLockProvider';

/** Behind the native splash until a check fails; then the ways to go on. */
export function LockScreen() {
  const { failure, unlock, isResetting, resetApp } = useAppLock();
  const { colors, spacing } = useTheme();
  const showAlert = useAlert();

  useEffect(() => {
    if (failure) void SplashScreen.hideAsync();
  }, [failure]);

  const reset = async () => {
    try {
      await resetApp();
    } catch {
      showAlert({
        title: 'Couldn’t clear the app data',
        message: 'Please try again in a moment.',
      });
    }
  };
  const confirmReset = () =>
    showAlert({
      title: 'Log out and clear app data?',
      message:
        'This removes your session and settings from this device. Your Guallet data stays in your account.',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: () => void reset(),
        },
      ],
    });

  if (!failure && !isResetting) {
    return (
      <View
        style={[
          styles.fill,
          { backgroundColor: colors.surface.background.page },
        ]}
      />
    );
  }

  // Not an AppScreen: this replaces the navigator, which that needs.
  return (
    <SafeAreaView
      style={[styles.fill, { backgroundColor: colors.surface.background.page }]}
    >
      <ModalLoaderOverlay isVisible={isResetting} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { gap: spacing.lg, padding: spacing.lg },
        ]}
      >
        <AuthIntro
          align="center"
          description={failure ?? 'Clearing the app data…'}
          icon="lock-closed-outline"
          title="Guallet is locked"
        />
        <Stack gap={spacing.sm}>
          <Button disabled={isResetting} onClick={() => void unlock()}>
            Try again
          </Button>
          <Button
            disabled={isResetting}
            onClick={confirmReset}
            variant="outline"
          >
            Log out and clear app data
          </Button>
        </Stack>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center' },
});
