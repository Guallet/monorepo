import { SelectionSheet } from '@/components/ui/SelectionSheet';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { formatMoney } from '@/utils/formatMoney';
import { useTheme } from '@guallet/luna-mobile';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { sortByCurrency } from '../utils/currencyTotals';

export function formatWidgetAmount(amount: number, currency: string): string {
  return formatMoney(amount, currency, { locale: 'en-GB' });
}

/** The part of a query that says what a widget can show. */
interface WidgetQuery {
  data: unknown;
  isError: boolean;
  fetchStatus: string;
  refetch: () => unknown;
}

interface DashboardWidgetProps {
  title: string;
  /** Opens the screen with everything the widget is a part of. */
  onViewAll: () => void;
  viewAllLabel?: string;
  /** The content waits until all of them have loaded. */
  queries: WidgetQuery[];
  isEmpty: boolean;
  emptyMessage: string;
  note?: string;
  children: ReactNode;
}

/** A dashboard card, which also handles loading, empty, failed and offline. */
export function DashboardWidget({
  title,
  onViewAll,
  viewAllLabel = 'See all',
  queries,
  isEmpty,
  emptyMessage,
  note,
  children,
}: Readonly<DashboardWidgetProps>) {
  const { borderRadius, colors, spacing, typography } = useTheme();
  const missing = queries.filter(({ data }) => data === undefined);
  const failed = queries.filter(({ isError }) => isError);

  let content = children;
  if (isEmpty) content = <WidgetText secondary>{emptyMessage}</WidgetText>;
  if (missing.length > 0) {
    content = (
      <View
        accessible
        accessibilityLabel={`Loading ${title}`}
        accessibilityState={{ busy: true }}
        style={{
          backgroundColor: colors.surface.background.secondary,
          borderRadius: borderRadius.md,
          height: 96,
        }}
      />
    );
  }
  if (missing.some(({ fetchStatus }) => fetchStatus === 'paused')) {
    content = (
      <WidgetText secondary>
        You’re offline. This will load when you’re back online.
      </WidgetText>
    );
  }
  const retry = () => {
    for (const query of failed) void query.refetch();
  };
  if (missing.some(({ isError }) => isError)) {
    content = (
      <WidgetRetry message="This couldn’t be loaded." onRetry={retry} />
    );
  } else if (failed.length > 0) {
    content = (
      <>
        {content}
        <WidgetRetry message="This may be out of date." onRetry={retry} />
      </>
    );
  }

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
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Text
          accessibilityRole="header"
          style={[
            styles.grow,
            {
              color: colors.text.primary,
              fontSize: typography.sizes.lg,
              fontWeight: '600',
            },
          ]}
        >
          {title}
        </Text>
        <WidgetLink
          accessibilityLabel={`${viewAllLabel}: ${title}`}
          label={viewAllLabel}
          onPress={onViewAll}
        />
      </View>
      {content}
      {missing.length === 0 &&
        queries.some(({ fetchStatus }) => fetchStatus === 'paused') && (
          <WidgetText secondary>You’re offline. Showing saved data.</WidgetText>
        )}
      {missing.length === 0 && note && (
        <WidgetText secondary>{note}</WidgetText>
      )}
    </View>
  );
}

function WidgetRetry({
  message,
  onRetry,
}: Readonly<{ message: string; onRetry: () => void }>) {
  const { spacing } = useTheme();
  return (
    <View style={[styles.row, { gap: spacing.sm }]}>
      <View style={styles.grow}>
        <WidgetText secondary>{message}</WidgetText>
      </View>
      <WidgetLink label="Try again" onPress={onRetry} />
    </View>
  );
}

export function WidgetLink({
  label,
  accessibilityLabel = label,
  onPress,
}: Readonly<{
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}>) {
  const { colors, typography } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.link}
    >
      <Text
        style={{
          color: colors.accent.primary,
          fontSize: typography.sizes.sm,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function WidgetText({
  children,
  secondary = false,
}: Readonly<{ children: ReactNode; secondary?: boolean }>) {
  const { colors, typography } = useTheme();
  let color = colors.text.primary;
  if (secondary) color = colors.text.secondary;
  return (
    <Text style={{ color, fontSize: typography.sizes.sm }}>{children}</Text>
  );
}

interface WidgetRowProps {
  label: string;
  detail?: string;
  amount: string;
  amountColor?: string;
  onPress?: () => void;
  /** A bar under the text, from 0 to 1. */
  progress?: { value: number; color: string };
}

/** A name with an amount, such as a budget or an account. */
export function WidgetRow({
  label,
  detail,
  amount,
  amountColor,
  onPress,
  progress,
}: Readonly<WidgetRowProps>) {
  const { colors, spacing, typography } = useTheme();
  let role: 'button' | undefined;
  if (onPress) role = 'button';
  return (
    <Pressable
      accessible
      accessibilityLabel={[label, detail, amount].filter(Boolean).join(', ')}
      accessibilityRole={role}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.item, { gap: spacing.xs }]}
    >
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.grow}>
          <Text
            numberOfLines={1}
            style={{
              color: colors.text.primary,
              fontSize: typography.sizes.sm,
              fontWeight: '600',
            }}
          >
            {label}
          </Text>
          {detail && (
            <Text
              numberOfLines={1}
              style={{
                color: colors.text.secondary,
                fontSize: typography.sizes.xs,
              }}
            >
              {detail}
            </Text>
          )}
        </View>
        <Text
          style={{
            color: amountColor ?? colors.text.primary,
            fontSize: typography.sizes.sm,
            fontVariant: ['tabular-nums'],
            fontWeight: '600',
          }}
        >
          {amount}
        </Text>
      </View>
      {progress && <WidgetBar {...progress} />}
    </Pressable>
  );
}

export function WidgetBar({
  value,
  color,
}: Readonly<{ value: number; color: string }>) {
  const { borderRadius, colors } = useTheme();
  const percent = Math.min(100, Math.max(0, value * 100));
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface.border.primary,
          borderRadius: borderRadius.sm,
        },
      ]}
    >
      <View
        style={{ backgroundColor: color, height: '100%', width: `${percent}%` }}
      />
    </View>
  );
}

/**
 * The currency a widget shows, as amounts in different ones can't be added up,
 * and a button to change it when there is more than one.
 */
export function useWidgetCurrency(
  title: string,
  items: readonly { currency: string }[],
) {
  const { defaultCurrency } = useMobileUserPreferences();
  const [selected, setSelected] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const currencies = [
    ...new Set(
      sortByCurrency(items, defaultCurrency).map((item) => item.currency),
    ),
  ];
  let currency = currencies[0] ?? defaultCurrency;
  if (selected && currencies.includes(selected)) currency = selected;

  let picker: ReactNode = null;
  if (currencies.length > 1) {
    picker = (
      <>
        <WidgetLink
          accessibilityLabel={`Currency of ${title}: ${currency}`}
          label={`In ${currency} · Change`}
          onPress={() => setIsOpen(true)}
        />
        <SelectionSheet
          onClose={() => setIsOpen(false)}
          onSelect={setSelected}
          options={currencies.map((code) => ({ id: code, label: code }))}
          selectedId={currency}
          title="Currency"
          visible={isOpen}
        />
      </>
    );
  }
  return { currency, picker };
}

const styles = StyleSheet.create({
  bar: { height: 6, overflow: 'hidden' },
  card: { borderWidth: 1 },
  grow: { flex: 1, minWidth: 0 },
  item: { justifyContent: 'center', minHeight: 44 },
  link: { justifyContent: 'center', minHeight: 44 },
  row: { alignItems: 'center', flexDirection: 'row' },
});
