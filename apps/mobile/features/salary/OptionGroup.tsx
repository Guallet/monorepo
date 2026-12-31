import { useTheme } from '@guallet/luna-mobile';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface OptionGroupProps<T extends string> {
  /** Says what is being chosen. */
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** A few options side by side, of which one is chosen. */
export function OptionGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: Readonly<OptionGroupProps<T>>) {
  const { borderRadius, colors, spacing, typography } = useTheme();
  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="radiogroup"
      style={[styles.group, { gap: spacing.xs }]}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        let backgroundColor = colors.surface.background.primary;
        let borderColor = colors.surface.border.primary;
        let color = colors.text.primary;
        if (isSelected) {
          backgroundColor = colors.surface.background.secondary;
          borderColor = colors.accent.primary;
          color = colors.accent.primary;
        }
        return (
          <Pressable
            key={option.value}
            accessibilityLabel={`${label}: ${option.label}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.option,
              {
                backgroundColor,
                borderColor,
                borderRadius: borderRadius.md,
                padding: spacing.sm,
              },
            ]}
          >
            <Text
              style={[styles.text, { color, fontSize: typography.sizes.sm }]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: 'row', flexWrap: 'wrap' },
  option: {
    borderWidth: 1,
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  text: { fontWeight: '600', textAlign: 'center' },
});
