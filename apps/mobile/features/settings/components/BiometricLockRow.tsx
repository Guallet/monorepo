import { useAlert, useTheme } from '@guallet/luna-mobile';
import { FingerprintIcon } from '@guallet/luna-mobile/icons';
import { useCallback, useEffect, useState } from 'react';
import {
  StyleSheet,
  Switch,
  Text,
  View,
  type AppStateStatus,
} from 'react-native';
import { useAppLock } from '@/features/app-lock/AppLockProvider';
import {
  getBiometricAvailability,
  type BiometricAvailability,
} from '@/features/app-lock/biometrics';
import { useAppState } from '@/hooks/useAppState';

const label = 'Require biometrics on app open';
const descriptions: Record<BiometricAvailability, string> = {
  available: 'Use your face or fingerprint each time the app starts.',
  'not-enrolled':
    'Set up a face or fingerprint in your device settings to use this.',
  'not-allowed': 'Allow Guallet to use Face ID in your device settings first.',
  none: 'This device has no face or fingerprint reader.',
};

export function BiometricLockRow() {
  const { borderRadius, colors, spacing, typography } = useTheme();
  const showAlert = useAlert();
  const { isEnabled, enable, disable } = useAppLock();
  const [isSaving, setIsSaving] = useState(false);
  const [availability, setAvailability] =
    useState<BiometricAvailability | null>(null);

  const checkAvailability = useCallback(() => {
    void getBiometricAvailability()
      .catch(() => 'none' as const)
      .then(setAvailability);
  }, []);
  useEffect(checkAvailability, [checkAvailability]);
  // The user may come back from adding a fingerprint in the device settings.
  useAppState(
    useCallback(
      (status: AppStateStatus) => {
        if (status === 'active') checkAvailability();
      },
      [checkAvailability],
    ),
  );

  const change = async (shouldEnable: boolean) => {
    setIsSaving(true);
    try {
      let failure: string | null = null;
      if (shouldEnable) failure = await enable();
      else await disable();
      if (failure) {
        showAlert({ title: 'Biometrics not turned on', message: failure });
      }
    } catch {
      showAlert({
        title: 'Couldn’t save the setting',
        message: 'Please try again in a moment.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const description = availability && descriptions[availability];
  // It can always be turned off, also after removing the last fingerprint.
  const isDisabled = isSaving || (!isEnabled && availability !== 'available');

  return (
    <View
      style={[
        styles.row,
        {
          gap: spacing.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        },
      ]}
    >
      <View
        style={[
          styles.icon,
          {
            backgroundColor: colors.button.secondary.default,
            borderRadius: borderRadius.md,
          },
        ]}
      >
        <FingerprintIcon
          accessibilityElementsHidden
          color={colors.accent.primary}
          importantForAccessibility="no"
          size={21}
        />
      </View>
      <View style={styles.text}>
        <Text
          style={[
            styles.label,
            { color: colors.text.primary, fontSize: typography.sizes.md },
          ]}
        >
          {label}
        </Text>
        {description && (
          <Text
            style={{
              color: colors.text.secondary,
              fontSize: typography.sizes.sm,
            }}
          >
            {description}
          </Text>
        )}
      </View>
      <Switch
        accessibilityHint={description ?? undefined}
        accessibilityLabel={label}
        disabled={isDisabled}
        onValueChange={(value) => void change(value)}
        trackColor={{ true: colors.accent.primary }}
        value={isEnabled}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row', minHeight: 64 },
  icon: {
    alignItems: 'center',
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  text: { flex: 1 },
  label: { fontWeight: '600' },
});
