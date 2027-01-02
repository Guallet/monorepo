import { CategoryPickerSheet } from '@/components/category-picker/CategoryPicker';
import { AppScreen } from '@/components/layout/AppScreen';
import { backHeaderOptions } from '@/components/layout/HeaderBackButton';
import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import {
  formatPreferenceDate,
  parsePreferenceDate,
} from '@/utils/formatPreferenceDate';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import {
  type InboxTransaction,
  useAccounts,
  useCategories,
  useClassificationMutations,
  useInfiniteTransactionInbox,
} from '@guallet/api-react';
import { useTheme, useToast } from '@guallet/luna-mobile';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl } from 'react-native';
import { InboxTransactionCard } from '../components/InboxTransactionCard';
import { TransactionState } from '../components/TransactionState';
import { useQuickSave } from '../useQuickSave';

const getSuggestedCategoryId = (transaction: InboxTransaction) =>
  transaction.processedCategoryId ?? transaction.suggestion?.categoryId;

export function TransactionInboxScreen() {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const save = useQuickSave();
  const inbox = useInfiniteTransactionInbox();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const { dateFormat } = useMobileUserPreferences();
  const { dismiss } = useClassificationMutations();
  const [isEndReached, setIsEndReached] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  // The same, for a second press before the next render.
  const busy = useRef(new Set<string>());
  const [choosing, setChoosing] = useState<InboxTransaction | null>(null);

  // The end can be reached while a change reloads the inbox. The list says so
  // only once, so the next page waits here for the reload to finish.
  const { hasNextPage, isFetching, fetchNextPage } = inbox;
  useEffect(() => {
    if (!isEndReached || isFetching) return;
    setIsEndReached(false);
    if (hasNextPage) void fetchNextPage();
  }, [isEndReached, isFetching, hasNextPage, fetchNextPage]);

  /** One change at a time for each transaction, until the inbox is reloaded. */
  async function runOnce(id: string, change: () => Promise<unknown>) {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    setBusyIds([...busy.current]);
    try {
      await change();
    } finally {
      busy.current.delete(id);
      setBusyIds([...busy.current]);
    }
  }

  const setCategory = (id: string, categoryId: string) =>
    runOnce(id, () => save(id, { categoryId }, 'Category saved'));

  const dismissSuggestion = (transaction: InboxTransaction) =>
    runOnce(transaction.id, async () => {
      if (!transaction.suggestion) return;
      const { id } = transaction.suggestion;
      try {
        await onlineOnly(() => dismiss.mutateAsync(id));
      } catch (error) {
        toast.error(
          changeErrorMessage(
            error,
            'Couldn’t dismiss the suggestion. Please try again.',
          ),
        );
      }
    });

  async function refresh() {
    setIsPulling(true);
    await inbox.refetch();
    setIsPulling(false);
  }

  if (inbox.isLoading) {
    return (
      <AppScreen headerOptions={backHeaderOptions} headerTitle="Inbox">
        <TransactionState title="Loading your inbox…" isLoading />
      </AppScreen>
    );
  }
  if (!inbox.data) {
    return (
      <AppScreen headerOptions={backHeaderOptions} headerTitle="Inbox">
        <TransactionState
          title="We couldn’t load your inbox"
          body="Check your connection and try again."
          action="Try again"
          onAction={() => void inbox.refetch()}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen headerOptions={backHeaderOptions} headerTitle="Inbox">
      <FlatList
        contentContainerStyle={{
          flexGrow: 1,
          gap: spacing.md,
          padding: spacing.md,
        }}
        data={inbox.transactions}
        keyExtractor={({ id }) => id}
        ListEmptyComponent={
          <TransactionState
            title="You’re all caught up"
            body="Transactions without a category appear here."
          />
        }
        ListFooterComponent={
          <>
            {inbox.isFetchNextPageError && (
              <TransactionState
                title="Couldn’t load more transactions"
                action="Try again"
                onAction={() => void fetchNextPage()}
              />
            )}
            {inbox.isFetchingNextPage && (
              <ActivityIndicator color={colors.accent.primary} />
            )}
          </>
        }
        onEndReached={() => {
          // The footer below makes the list longer, and so calls this again.
          if (inbox.isFetchingNextPage || inbox.isFetchNextPageError) return;
          setIsEndReached(true);
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            onRefresh={() => void refresh()}
            // Not after each change, which also loads the inbox again.
            // Without a connection the request waits, and nothing is loading.
            refreshing={isPulling && inbox.fetchStatus === 'fetching'}
            tintColor={colors.accent.primary}
          />
        }
        renderItem={({ item }) => {
          const suggested = categories.find(
            ({ id }) => id === getSuggestedCategoryId(item),
          );
          return (
            <InboxTransactionCard
              accountName={
                accounts.find(({ id }) => id === item.accountId)?.name
              }
              date={formatPreferenceDate(
                parsePreferenceDate(item.date),
                dateFormat,
              )}
              isBusy={busyIds.includes(item.id)}
              onChooseCategory={() => setChoosing(item)}
              onConfirm={() => {
                if (suggested) void setCategory(item.id, suggested.id);
              }}
              onDismiss={() => void dismissSuggestion(item)}
              onOpen={() => router.push(`/transactions/${item.id}`)}
              suggestedCategory={suggested?.name}
              transaction={item}
            />
          );
        }}
      />
      <CategoryPickerSheet
        categories={categories}
        isOpen={choosing !== null}
        onChange={(categoryId) => {
          if (choosing && categoryId) {
            void setCategory(choosing.id, categoryId);
          }
        }}
        onClose={() => setChoosing(null)}
        selectionMode="single"
        value={null}
      />
    </AppScreen>
  );
}
