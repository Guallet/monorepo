import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import { useUser } from '@guallet/api-react';
import { useTheme } from '@guallet/luna-mobile';
import {
  DashboardNotifications,
  NotificationBell,
} from '@/features/notifications/components/DashboardNotifications';
import { WealthCard } from '@/features/dashboard/components/WealthCard';
import {
  BudgetsWidget,
  CurrentAccountsWidget,
  RecentTransactionsWidget,
  RecurringPaymentsWidget,
  TransactionInboxWidget,
} from '@/features/dashboard/components/OverviewWidgets';
import {
  BalanceTrendWidget,
  IncomeAndSpendingWidget,
  MonthlyInAndOutWidget,
  SpendingByCategoryWidget,
} from '@/features/dashboard/components/PeriodWidgets';
import { SavingGoalsWidget } from '@/features/dashboard/components/SavingGoalsWidget';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { formatPreferenceDate } from '@/utils/formatPreferenceDate';
import { useRefreshOnReturn } from '@/features/dashboard/hooks/useRefreshOnReturn';
import { useToday } from '@/features/dashboard/hooks/useToday';
import {
  getPeriod,
  PERIOD_OPTIONS,
  type PeriodId,
} from '@/features/dashboard/models/period';
import { SelectionSheet } from '@/components/ui/SelectionSheet';
import { ChevronDownIcon } from '@guallet/luna-mobile/icons';

function formatGreetingDate(
  date: Date,
  languageTag: string,
  dateFormat: ReturnType<typeof useMobileUserPreferences>['dateFormat'],
): string {
  const weekday = new Intl.DateTimeFormat(languageTag, {
    weekday: 'long',
  }).format(date);
  return `${weekday}, ${formatPreferenceDate(date, dateFormat)}`;
}

function getFirstName(fullName: string): string {
  return fullName.split(' ')[0] ?? fullName;
}

export default function DashboardScreen() {
  const { borderRadius, colors, spacing, typography } = useTheme();
  const { user } = useUser();
  const { languageTag, dateFormat } = useMobileUserPreferences();
  const today = useToday();
  useRefreshOnReturn();
  const [periodId, setPeriodId] = useState<PeriodId>('last30Days');
  const [isPeriodSheetOpen, setIsPeriodSheetOpen] = useState(false);
  const period = useMemo(() => getPeriod(periodId, today), [periodId, today]);

  const firstName = user ? getFirstName(user.name) : '';

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: colors.surface.background.page },
      ]}
      edges={['top', 'left', 'right']}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { padding: spacing.md, gap: spacing.md },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting */}
        <View style={[styles.greetingRow, { gap: spacing.sm }]}>
          <View style={styles.greeting}>
            <Text
              style={[
                styles.greetingTitle,
                { color: colors.text.primary, fontSize: typography.sizes.xxl },
              ]}
            >
              Hi, {firstName}
            </Text>
            <Text
              style={[
                styles.greetingDate,
                { color: colors.text.secondary, fontSize: typography.sizes.sm },
              ]}
            >
              {formatGreetingDate(today, languageTag, dateFormat)}
            </Text>
          </View>

          <NotificationBell />
        </View>

        <Pressable
          accessibilityHint="Changes the dates of the dashboard"
          accessibilityLabel={`Period: ${period.label}`}
          accessibilityRole="button"
          onPress={() => setIsPeriodSheetOpen(true)}
          style={[
            styles.period,
            {
              backgroundColor: colors.surface.background.primary,
              borderColor: colors.surface.border.primary,
              borderRadius: borderRadius.lg,
              gap: spacing.sm,
              paddingHorizontal: spacing.md,
            },
          ]}
        >
          <Text
            style={{
              color: colors.text.primary,
              fontSize: typography.sizes.sm,
              fontWeight: '600',
            }}
          >
            {period.label}
          </Text>
          <ChevronDownIcon color={colors.text.secondary} size={18} />
        </Pressable>

        <WealthCard period={period} />
        <DashboardNotifications />
        <IncomeAndSpendingWidget period={period} />
        <BalanceTrendWidget period={period} />
        <BudgetsWidget today={today} />
        <RecentTransactionsWidget />
        <RecurringPaymentsWidget />
        <MonthlyInAndOutWidget period={period} />
        <SpendingByCategoryWidget period={period} />
        <TransactionInboxWidget />
        <SavingGoalsWidget />
        <CurrentAccountsWidget />

        {/* Bottom padding for tab bar */}
        <View style={styles.bottomPad} />
      </ScrollView>
      <SelectionSheet
        onClose={() => setIsPeriodSheetOpen(false)}
        onSelect={(id) => setPeriodId(id as PeriodId)}
        options={[...PERIOD_OPTIONS]}
        selectedId={periodId}
        title="Period"
        visible={isPeriodSheetOpen}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  greetingRow: { flexDirection: 'row', alignItems: 'center' },
  period: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    flexDirection: 'row',
    minHeight: 44,
  },
  greeting: {
    flex: 1,
    gap: 2,
  },
  greetingTitle: {
    fontWeight: '700',
  },
  greetingDate: {
    fontWeight: '400',
  },
  bottomPad: {
    height: 16,
  },
});
