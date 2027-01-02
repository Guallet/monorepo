import { Ionicons } from '@expo/vector-icons';
import {
  type Transaction,
  useInfiniteTransactions,
  useTransactionInbox,
  useAccounts,
  useCategories,
} from '@guallet/api-react';
import { useTheme } from '@guallet/luna-mobile';
import { useRouter } from 'expo-router';
import { type ComponentProps, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TransactionFiltersSheet } from '../components/TransactionFiltersSheet';
import { TransactionState } from '../components/TransactionState';
import { TransactionRow } from '../components/TransactionRow';
import { TransactionListFilters } from '../models';
import { QuickEditSheet } from '../components/QuickEditSheet';
import { groupTransactionsByDate } from '../utils';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { formatPreferenceDate } from '@/utils/formatPreferenceDate';

export function TransactionsListScreen() {
  const { colors, spacing, typography } = useTheme();
  const router = useRouter();
  const [filters, setFilters] = useState<TransactionListFilters>({});
  const [filtersVisible, setFiltersVisible] = useState(false);
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const { dateFormat } = useMobileUserPreferences();
  const query = useInfiniteTransactions(filters);

  const accountNames = useMemo(
    () => new Map(accounts.map((account) => [account.id, account.name])),
    [accounts],
  );
  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories],
  );
  const sections = useMemo(
    () => groupTransactionsByDate(query.transactions, dateFormat),
    [dateFormat, query.transactions],
  );

  const [quickEdit, setQuickEdit] = useState<Transaction | null>(null);
  // One row is enough: only the total is used.
  const { metadata: inboxMetadata } = useTransactionInbox({ pageSize: 1 });
  const inboxCount = inboxMetadata?.total ?? 0;
  let inboxLabel = 'Inbox';
  if (inboxCount > 0) inboxLabel = `Inbox, ${inboxCount} to review`;

  const activeFilterCount =
    Number(Boolean(filters.accounts?.length)) +
    Number(Boolean(filters.categories?.length)) +
    Number(Boolean(filters.startDate && filters.endDate));

  let transactionsContent: ReactNode;
  if (query.isLoading) {
    transactionsContent = (
      <TransactionState title="Loading transactions…" isLoading />
    );
  } else if (!query.data) {
    // Also without a connection, where the request waits and doesn't fail.
    transactionsContent = (
      <TransactionState
        title="We couldn’t load your transactions"
        body="Check your connection and try again."
        action="Try again"
        onAction={() => void query.refetch()}
      />
    );
  } else {
    let emptyState = (
      <TransactionState
        title="No transactions yet"
        body="Add one, or connect a bank account on the web."
        action="Add transaction"
        onAction={() => router.push('/transactions/new')}
      />
    );
    if (activeFilterCount > 0) {
      emptyState = (
        <TransactionState
          title="No transactions found"
          body="Try other filters."
          action="Clear filters"
          onAction={() => setFilters({})}
        />
      );
    }
    let listFooter: ReactNode = undefined;
    if (query.isFetchNextPageError) {
      listFooter = (
        <TransactionState
          title="Couldn’t load more transactions"
          action="Try again"
          onAction={() => void query.fetchNextPage()}
        />
      );
    }
    if (query.isFetchingNextPage) {
      listFooter = (
        <ActivityIndicator
          style={{ paddingVertical: spacing.lg }}
          color={colors.accent.primary}
        />
      );
    }

    transactionsContent = (
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        renderSectionHeader={({ section }) => (
          <Text
            style={[
              styles.sectionTitle,
              {
                backgroundColor: colors.surface.background.page,
                color: colors.text.secondary,
                fontSize: typography.sizes.xs,
                paddingHorizontal: spacing.md,
                paddingTop: spacing.md,
                paddingBottom: spacing.xs,
              },
            ]}
          >
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <TransactionRow
            transaction={item}
            accountName={accountNames.get(item.accountId)}
            categoryName={getCategoryName(item.categoryId, categoryNames)}
            onPress={() => router.push(`/transactions/${item.id}`)}
            onMore={() => setQuickEdit(item)}
          />
        )}
        contentContainerStyle={[
          styles.listContent,
          sections.length === 0 && styles.emptyListContent,
          { paddingBottom: spacing.xl },
        ]}
        stickySectionHeadersEnabled={false}
        onEndReached={() => {
          // After a failure only the button tries again: the footer makes the
          // list longer, which calls this again.
          if (
            query.hasNextPage &&
            !query.isFetchingNextPage &&
            !query.isFetchNextPageError
          ) {
            void query.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            onRefresh={async () => {
              await query.refetch();
            }}
            tintColor={colors.accent.primary}
          />
        }
        ListEmptyComponent={emptyState}
        ListFooterComponent={listFooter}
      />
    );
  }

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[
        styles.safeArea,
        { backgroundColor: colors.surface.background.page },
      ]}
    >
      <View style={[styles.header, { paddingHorizontal: spacing.md }]}>
        <View style={styles.headerText}>
          <Text
            adjustsFontSizeToFit
            numberOfLines={1}
            style={[
              styles.title,
              { color: colors.text.primary, fontSize: typography.sizes.xxl },
            ]}
          >
            Transactions
          </Text>
          <Text
            style={{
              color: colors.text.secondary,
              fontSize: typography.sizes.sm,
            }}
          >
            Your spending and income
          </Text>
        </View>
        <View style={styles.headerActions}>
          <HeaderButton
            count={inboxCount}
            icon="file-tray-outline"
            label={inboxLabel}
            onPress={() => router.push('/transactions/inbox')}
          />
          <HeaderButton
            count={activeFilterCount}
            icon="options-outline"
            label="Filter transactions"
            onPress={() => setFiltersVisible(true)}
          />
          <HeaderButton
            icon="add"
            label="Add transaction"
            onPress={() => router.push('/transactions/new')}
          />
        </View>
      </View>

      <View style={[styles.chips, { paddingHorizontal: spacing.md }]}>
        <FilterChip
          label={getDateChipLabel(filters, dateFormat)}
          active={Boolean(filters.startDate && filters.endDate)}
          onPress={() => setFiltersVisible(true)}
        />
        <FilterChip
          label={getSelectionChipLabel(
            filters.accounts,
            accounts.length,
            'Accounts',
          )}
          active={Boolean(filters.accounts?.length)}
          onPress={() => setFiltersVisible(true)}
        />
        <FilterChip
          label={getSelectionChipLabel(
            filters.categories,
            categories.length,
            'Categories',
          )}
          active={Boolean(filters.categories?.length)}
          onPress={() => setFiltersVisible(true)}
        />
      </View>

      {transactionsContent}

      <QuickEditSheet
        categories={categories}
        onClose={() => setQuickEdit(null)}
        transaction={quickEdit}
      />
      <TransactionFiltersSheet
        visible={filtersVisible}
        filters={filters}
        accounts={accounts}
        categories={categories}
        onClose={() => setFiltersVisible(false)}
        onApply={(nextFilters) => {
          setFilters(nextFilters);
          setFiltersVisible(false);
        }}
      />
    </SafeAreaView>
  );
}

function HeaderButton({
  icon,
  label,
  count = 0,
  onPress,
}: Readonly<{
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  count?: number;
  onPress: () => void;
}>) {
  const { borderRadius, colors } = useTheme();
  let badge = String(count);
  if (count > 99) badge = '99+';
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => {
        let opacity = 1;
        if (pressed) opacity = 0.7;

        return [
          styles.headerButton,
          {
            backgroundColor: colors.surface.background.primary,
            borderColor: colors.surface.border.primary,
            borderRadius: borderRadius.md,
            opacity,
          },
        ];
      }}
    >
      <Ionicons name={icon} size={21} color={colors.text.primary} />
      {count > 0 && (
        <View
          style={[styles.badge, { backgroundColor: colors.accent.primary }]}
        >
          <Text
            style={{ color: colors.button.onPrimary.default, fontSize: 11 }}
          >
            {badge}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function FilterChip({
  label,
  active,
  onPress,
}: Readonly<{
  label: string;
  active: boolean;
  onPress: () => void;
}>) {
  const { colors, borderRadius, typography } = useTheme();
  let backgroundColor = colors.surface.background.primary;
  let borderColor = colors.surface.border.primary;
  let textColor = colors.text.primary;
  if (active) {
    backgroundColor = colors.accent.primary;
    borderColor = colors.accent.primary;
    textColor = colors.button.onPrimary.default;
  }

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => {
        let opacity = 1;
        if (pressed) opacity = 0.7;

        return [
          styles.chip,
          {
            backgroundColor,
            borderColor,
            borderRadius: borderRadius.md,
            opacity,
          },
        ];
      }}
    >
      <Text
        style={{
          color: textColor,
          fontSize: typography.sizes.xs,
          fontWeight: '600',
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function getDateChipLabel(
  filters: TransactionListFilters,
  dateFormat: ReturnType<typeof useMobileUserPreferences>['dateFormat'],
): string {
  if (!filters.startDate || !filters.endDate) return 'Any date';
  return `${formatPreferenceDate(filters.startDate, dateFormat)} – ${formatPreferenceDate(filters.endDate, dateFormat)}`;
}

function getSelectionChipLabel(
  selected: string[] | undefined,
  total: number,
  name: string,
): string {
  if (!selected?.length || selected.length === total) return `All ${name}`;
  return `${selected.length} ${name.toLowerCase()}`;
}

function getCategoryName(
  categoryId: string | null,
  categoryNames: Map<string, string>,
): string | undefined {
  if (!categoryId) return undefined;
  return categoryNames.get(categoryId);
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    minHeight: 78,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontWeight: '700',
  },
  headerText: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: -4,
    top: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  chip: {
    maxWidth: 140,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  listContent: {
    flexGrow: 1,
  },
  emptyListContent: {
    justifyContent: 'center',
  },
  sectionTitle: {
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
});
