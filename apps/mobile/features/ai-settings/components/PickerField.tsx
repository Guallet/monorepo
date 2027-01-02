import { InstitutionText } from '@/features/institutions/components/InstitutionUi';
import { useTheme } from '@guallet/luna-mobile';
import { ChevronRightIcon } from '@guallet/luna-mobile/icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface PickerFieldProps {
  label: string;
  value: string | null;
  placeholder: string;
  error?: string;
  disabled?: boolean;
  onPress: () => void;
}

/** A form field that opens a sheet to choose its value. */
export function PickerField({
  label,
  value,
  placeholder,
  error,
  disabled = false,
  onPress,
}: Readonly<PickerFieldProps>) {
  const { borderRadius, colors, spacing, typography } = useTheme();
  let borderColor = colors.surface.border.primary;
  if (error) borderColor = colors.status.error;
  let color = colors.text.primary;
  if (!value) color = colors.text.placeholder;

  return (
    <View style={{ gap: spacing.xs }}>
      <InstitutionText>{label}</InstitutionText>
      <Pressable
        accessibilityHint={error}
        accessibilityLabel={`${label}: ${value ?? placeholder}`}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[
          styles.field,
          {
            backgroundColor: colors.surface.background.primary,
            borderColor,
            borderRadius: borderRadius.md,
            gap: spacing.sm,
            padding: spacing.md,
          },
          disabled && styles.disabled,
        ]}
      >
        <Text style={[styles.value, { color, fontSize: typography.sizes.md }]}>
          {value ?? placeholder}
        </Text>
        <ChevronRightIcon color={colors.text.secondary} size={20} />
      </Pressable>
      {error && <InstitutionText error>{error}</InstitutionText>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { alignItems: 'center', borderWidth: 1, flexDirection: 'row' },
  disabled: { opacity: 0.6 },
  value: { flex: 1 },
});
