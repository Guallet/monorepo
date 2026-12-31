import { AuthIntro, AuthScreen } from '@/features/login/components/AuthLayout';
import { Button, Stack, useAlert, useTheme } from '@guallet/luna-mobile';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppLock } from './AppLockProvider';

/** Behind the native splash until a check fails; then the ways to go on. */
export function LockScreen() {
  const { failure, unlock, resetApp } = useAppLock();
  const { colors, spacing } = useTheme();
  const showAlert = useAlert();
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (failure) void SplashScreen.hideAsync();
  }, [failure]);

  const reset = async () => {
    setIsResetting(true);
    try {
      await resetApp();
    } catch {
      setIsResetting(false);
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

  return (
    <AuthScreen
      contentStyle={styles.content}
      isHeaderVisible={false}
      isLoading={isResetting}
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
        <Button disabled={isResetting} onClick={confirmReset} variant="outline">
          Log out and clear app data
        </Button>
      </Stack>
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { justifyContent: 'center' },
});
