import { Label, Title, useTheme } from '@guallet/luna-mobile';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

interface AccountSectionCardProps {
  title: string;
  /** Short note at the other end of the title, such as the period. */
  note?: string;
  children: ReactNode;
}

export function AccountSectionCard({
  title,
  note,
  children,
}: Readonly<AccountSectionCardProps>) {
  const { borderRadius, colors, spacing } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface.background.primary,
          borderColor: colors.surface.border.primary,
          borderRadius: borderRadius.lg,
          gap: spacing.sm,
          padding: spacing.md,
        },
      ]}
    >
      <View style={styles.header}>
        <Title accessibilityRole="header" size="lg">
          {title}
        </Title>
        {note && (
          <Label color={colors.text.secondary} size="xs">
            {note}
          </Label>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  header: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
