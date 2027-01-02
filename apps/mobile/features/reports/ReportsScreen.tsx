import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  useAccounts,
  useCategories,
  useMonthlyReport,
} from '@guallet/api-react';
import { BottomSheet, useTheme } from '@guallet/luna-mobile';
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@guallet/luna-mobile/icons';
import { AppScreen } from '@/components/layout/AppScreen';
import { SelectionSheet } from '@/components/ui/SelectionSheet';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import type { MonthlyReportCurrencyDto } from '@guallet/api-client';
import { CategoryDonut } from './components/CategoryDonut';
import {
  ReportAmount,
  ReportButton as Button,
  ReportCard,
  ReportCategoryRows,
  ReportText,
} from './components/ReportUi';
import {
  ReportFiltersSheet,
  type ReportFilters,
} from './components/ReportFiltersSheet';
import { ReportPeriodSheet } from './components/ReportPeriodSheet';
import {
  categoryDetails,
  periodLabel,
  previousMonth,
  reportCategories,
  shiftMonth,
  type ReportCategory,
  type ReportView,
} from './reportModels';
import { negateDecimal, toDecimalAmount } from './decimalAmounts';

const tabs: { id: ReportView; label: string }[] = [
  { id: 'spending', label: 'Spending' },
  { id: 'income', label: 'Income' },
  { id: 'cashflow', label: 'Cash flow' },
];

export default function ReportsScreen() {
  const router = useRouter();
  const { colors, spacing, typography, borderRadius } = useTheme();
  const { languageTag, defaultCurrency } = useMobileUserPreferences();
  const [period, setPeriod] = useState(previousMonth);
  const [view, setView] = useState<ReportView>('spending');
  const [filters, setFilters] = useState<ReportFilters>({
    accounts: [],
    categories: [],
  });
  const [periodOpen, setPeriodOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  // Null follows the user's default currency until they pick another one.
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);
  // Category ids, resolved against the latest report on every render.
  const [detailPath, setDetailPath] = useState<string[]>([]);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const focusedOnce = useRef(false);
  const accountsQuery = useAccounts();
  const categoriesQuery = useCategories();
  const query = useMonthlyReport({ ...period, ...filters });
  const { refetch } = query;
  // Reports reflect edits made elsewhere even when the user returns via Back.
  useFocusEffect(
    useCallback(() => {
      // The query already fetches on mount; only refetch on later focuses.
      if (!focusedOnce.current) {
        focusedOnce.current = true;
        return;
      }
      void refetch({ cancelRefetch: false });
    }, [refetch]),
  );
  const reports = query.report?.currencies ?? [];
  const excludedCount = query.report?.excludedTransactionCount ?? 0;
  const excludedNotice = excludedTransactionsNotice(
    excludedCount,
    query.report?.excludedCurrencies ?? [],
  );
  const currencyReport =
    reports.find(
      (report) => report.currency === (selectedCurrency ?? defaultCurrency),
    ) ?? reports[0];
  const currency = currencyReport?.currency ?? defaultCurrency;
  const label = periodLabel(period, languageTag);
  const { heading, total, totalAmount, rows, income } = categorySummary(
    currencyReport,
    view,
  );
  const scope = scopeLabel(filters);
  const filterCount = filters.accounts.length + filters.categories.length;
  const filtersLabel = filterCount ? `Filters (${filterCount})` : 'Filters';
  const { currentMonth, minPeriod, maxPeriod } = periodLimits(period);
  const detailRows = resolveDetailPath(rows, detailPath);
  const detail = detailRows.at(-1);
  // A refetch can drop categories from the open path. Forget them, so a later
  // refetch that restores them can't reopen the sheet on its own.
  if (detailRows.length < detailPath.length)
    setDetailPath(detailRows.map((category) => category.id));
  const filterLoading = accountsQuery.isLoading || categoriesQuery.isLoading;
  const filterError = accountsQuery.isError || categoriesQuery.isError;

  function changePeriod(next: typeof period) {
    setPeriod(next);
    setPeriodOpen(false);
    setDetailPath([]);
  }
  async function pullToRefresh() {
    setPullRefreshing(true);
    try {
      await query.refetch();
    } finally {
      setPullRefreshing(false);
    }
  }
  function resetFilters() {
    setFilters({ accounts: [], categories: [] });
    setDetailPath([]);
  }

  let content;
  if (query.isLoading) {
    content = (
      <ReportCard>
        <ActivityIndicator
          color={colors.accent.primary}
          accessibilityLabel="Loading report"
        />
        <ReportText>Loading your report…</ReportText>
      </ReportCard>
    );
  } else if (query.isError) {
    content = (
      <ReportCard>
        <ReportText heading>Couldn’t load your report</ReportText>
        <ReportText secondary>Check your connection and try again.</ReportText>
        <Button onClick={() => void query.refetch()}>Try again</Button>
      </ReportCard>
    );
  } else if (!currencyReport) {
    let emptyHeading = 'No transactions in this period';
    let emptyHint = 'Choose a different month or reset the filters.';
    if (excludedCount > 0) {
      emptyHeading = 'No transactions can be shown';
      emptyHint = excludedNotice;
    }
    content = (
      <ReportCard>
        <ReportText heading>{emptyHeading}</ReportText>
        <ReportText secondary>{emptyHint}</ReportText>
        <Button variant="outline" onClick={() => setPeriodOpen(true)}>
          Change period
        </Button>
        {filterCount > 0 && (
          <Button variant="outline" onClick={resetFilters}>
            Reset filters
          </Button>
        )}
      </ReportCard>
    );
  } else if (view === 'cashflow') {
    content = (
      <>
        <ReportCard>
          <ReportText secondary>NET CASH FLOW</ReportText>
          <ReportAmount
            amount={toDecimalAmount(currencyReport.net)}
            currency={currency}
            locale={languageTag}
            large
          />
          <ReportText secondary>Income minus expenses · {label}</ReportText>
        </ReportCard>
        <ReportCard>
          <ReportText heading>Monthly breakdown</ReportText>
          <ReportText>Income</ReportText>
          <ReportAmount
            amount={toDecimalAmount(currencyReport.income)}
            currency={currency}
            locale={languageTag}
            large
          />
          <ReportText>Expenses</ReportText>
          <ReportAmount
            amount={negateDecimal(currencyReport.expenses)}
            currency={currency}
            locale={languageTag}
            large
          />
        </ReportCard>
      </>
    );
  } else if (total === 0) {
    let title = 'No spending in this period';
    if (income) title = 'No income in this period';
    content = (
      <ReportCard>
        <ReportText heading>{title}</ReportText>
        <ReportText secondary>
          Switch reports or choose another month.
        </ReportText>
        <Button variant="outline" onClick={() => setPeriodOpen(true)}>
          Change period
        </Button>
        {filterCount > 0 && (
          <Button variant="outline" onClick={resetFilters}>
            Reset filters
          </Button>
        )}
      </ReportCard>
    );
  } else {
    content = (
      <>
        <ReportCard>
          <CategoryDonut
            rows={rows}
            total={total}
            totalAmount={totalAmount}
            currency={currency}
            locale={languageTag}
            income={income}
            period={label}
          />
        </ReportCard>
        <ReportCard>
          <ReportText heading>{heading}</ReportText>
          <ReportCategoryRows
            rows={rows}
            total={total}
            currency={currency}
            locale={languageTag}
            income={income}
            onSelect={(row) => setDetailPath([row.id])}
          />
        </ReportCard>
      </>
    );
  }

  return (
    <AppScreen
      isHeaderVisible={false}
      safeAreaEdges={['top', 'left', 'right', 'bottom']}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={pullRefreshing}
            onRefresh={() => void pullToRefresh()}
            tintColor={colors.accent.primary}
          />
        }
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to dashboard"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
          style={[styles.back, { gap: spacing.xs }]}
        >
          <ChevronLeftIcon
            size={spacing.lg}
            color={colors.accent.primary}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
          <Text
            style={{
              color: colors.accent.primary,
              fontSize: typography.sizes.md,
            }}
          >
            Dashboard
          </Text>
        </Pressable>
        <Text
          accessibilityRole="header"
          style={{
            color: colors.text.primary,
            fontSize: typography.sizes.xxl,
            fontWeight: '700',
          }}
        >
          Reports
        </Text>
        <ReportText secondary>See where your money goes</ReportText>
        <View style={[styles.toolbar, { gap: spacing.sm }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Choose report month, ${label}`}
            onPress={() => setPeriodOpen(true)}
            style={[
              styles.month,
              {
                padding: spacing.md,
                gap: spacing.sm,
                borderRadius: borderRadius.lg,
                borderColor: colors.surface.border.primary,
                backgroundColor: colors.surface.background.primary,
              },
            ]}
          >
            <View style={styles.flex}>
              <ReportText>{label}</ReportText>
            </View>
            <ChevronDownIcon
              size={spacing.lg}
              color={colors.accent.primary}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </Pressable>
          <Button variant="outline" onClick={() => setFiltersOpen(true)}>
            {filtersLabel}
          </Button>
        </View>
        <View style={[styles.toolbar, { gap: spacing.sm }]}>
          <MonthArrow
            label="Previous month"
            previous
            disabled={minPeriod}
            onPress={() => changePeriod(shiftMonth(period, -1))}
          />
          <View style={styles.flex}>
            <ReportText secondary>
              {scope} · {currency}
            </ReportText>
            {currentMonth && (
              <ReportText secondary>
                Current month · includes all dates this month
              </ReportText>
            )}
          </View>
          <MonthArrow
            label="Next month"
            disabled={maxPeriod}
            onPress={() => changePeriod(shiftMonth(period, 1))}
          />
        </View>
        {reports.length > 1 && (
          <Button variant="outline" onClick={() => setCurrencyOpen(true)}>
            {`Currency: ${currency}`}
          </Button>
        )}
        <View
          accessibilityRole="tablist"
          style={[
            styles.tabs,
            {
              padding: spacing.xs,
              borderRadius: borderRadius.md,
              backgroundColor: colors.surface.background.secondary,
            },
          ]}
        >
          {tabs.map((tab) => {
            let backgroundColor = colors.surface.background.secondary;
            let color = colors.text.secondary;
            if (view === tab.id) {
              backgroundColor = colors.surface.background.primary;
              color = colors.accent.primary;
            }
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: view === tab.id }}
                onPress={() => {
                  setView(tab.id);
                  setDetailPath([]);
                }}
                style={[
                  styles.tab,
                  {
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.xs,
                    borderRadius: borderRadius.md,
                    backgroundColor,
                  },
                ]}
              >
                <Text
                  style={{
                    color,
                    fontSize: typography.sizes.sm,
                    fontWeight: '600',
                    textAlign: 'center',
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {content}
        {excludedCount > 0 && currencyReport && (
          <ReportText secondary>{excludedNotice}</ReportText>
        )}
        <ReportText secondary>
          Positive amounts are income; negative amounts are spending. Transfers
          and refunds are included. Currencies are shown separately. Reports use
          UTC calendar months.
        </ReportText>
      </ScrollView>
      {periodOpen && (
        <ReportPeriodSheet
          period={period}
          locale={languageTag}
          onClose={() => setPeriodOpen(false)}
          onSelect={changePeriod}
        />
      )}
      {filtersOpen && (
        <ReportFiltersSheet
          applied={filters}
          accounts={accountsQuery.accounts}
          categories={categoriesQuery.categories}
          loading={filterLoading}
          error={filterError}
          onRetry={() => {
            void accountsQuery.refetch();
            void categoriesQuery.refetch();
          }}
          onClose={() => setFiltersOpen(false)}
          onApply={(next) => {
            setFilters(next);
            setFiltersOpen(false);
            setDetailPath([]);
          }}
        />
      )}
      <SelectionSheet
        visible={currencyOpen}
        title="Report currency"
        options={reports.map((report) => ({
          id: report.currency,
          label: report.currency,
        }))}
        selectedId={currency}
        onClose={() => setCurrencyOpen(false)}
        onSelect={(id) => {
          if (id) setSelectedCurrency(id);
          setDetailPath([]);
        }}
      />
      {detail && (
        <BottomSheet
          isOpen
          title={detail.name}
          showCloseIcon
          onClose={() => setDetailPath([])}
          snapPoints={['full']}
        >
          <ScrollView
            contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
          >
            {detailRows.length > 1 && (
              <Button
                variant="outline"
                onClick={() =>
                  setDetailPath(
                    detailRows.slice(0, -1).map((category) => category.id),
                  )
                }
              >
                Back to parent category
              </Button>
            )}
            <ReportText secondary>
              {label} · {currency}
            </ReportText>
            <ReportCategoryRows
              rows={categoryDetails(detail)}
              total={detail.amount}
              currency={currency}
              locale={languageTag}
              income={income}
              onSelect={(row) =>
                setDetailPath([
                  ...detailRows.map((category) => category.id),
                  row.id,
                ])
              }
            />
          </ScrollView>
        </BottomSheet>
      )}
    </AppScreen>
  );
}

function categorySummary(
  report: MonthlyReportCurrencyDto | undefined,
  view: ReportView,
) {
  const income = view === 'income';
  const heading = income ? 'Income by category' : 'Spending by category';
  if (!report)
    return { heading, total: 0, totalAmount: '0' as const, rows: [], income };
  const totalAmount = toDecimalAmount(income ? report.income : report.expenses);
  return {
    heading,
    income,
    total: Number(totalAmount),
    totalAmount,
    rows: reportCategories(report, income ? 'income' : 'spending'),
  };
}

function excludedTransactionsNotice(count: number, currencies: string[]) {
  if (count === 0) return '';
  let codes = '';
  if (currencies.length) codes = ` (${currencies.join(', ')})`;
  if (count === 1)
    return `1 transaction in an unsupported currency${codes} isn’t included.`;
  return `${count} transactions in unsupported currencies${codes} aren’t included.`;
}

function scopeLabel(filters: ReportFilters) {
  let scope = 'All accounts';
  if (filters.accounts.length)
    scope = countLabel(filters.accounts.length, 'account', 'accounts');
  if (filters.categories.length)
    scope += ` · ${countLabel(filters.categories.length, 'category', 'categories')}`;
  return scope;
}

function periodLimits(period: { year: number; month: number }) {
  const today = new Date();
  const selected = period.year * 12 + period.month;
  const current = today.getUTCFullYear() * 12 + today.getUTCMonth() + 1;
  return {
    currentMonth: selected === current,
    maxPeriod: selected >= current,
    minPeriod: period.year === 1900 && period.month === 1,
  };
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural} selected`;
}

// Walks the ids down the current report so refetched amounts stay in sync and
// categories that no longer have activity close their detail sheets.
function resolveDetailPath(rows: ReportCategory[], ids: string[]) {
  const path: ReportCategory[] = [];
  let level = rows;
  for (const id of ids) {
    const row = level.find((candidate) => candidate.id === id);
    if (!row) break;
    path.push(row);
    level = categoryDetails(row);
  }
  return path;
}

function MonthArrow({
  label,
  previous = false,
  disabled,
  onPress,
}: Readonly<{
  label: string;
  previous?: boolean;
  disabled: boolean;
  onPress: () => void;
}>) {
  const { colors, spacing } = useTheme();
  let Icon = ChevronRightIcon;
  let color = colors.accent.primary;
  if (previous) Icon = ChevronLeftIcon;
  if (disabled) color = colors.text.disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.arrow}
    >
      <Icon
        size={spacing.lg}
        color={color}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  flex: { flex: 1 },
  toolbar: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  month: {
    flex: 1,
    minWidth: 160,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  tabs: { flexDirection: 'row', alignItems: 'stretch' },
  tab: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
