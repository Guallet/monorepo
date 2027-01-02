import {
  Button,
  KeyboardAwareScrollView,
  TextInput,
  useTheme,
} from '@guallet/luna-mobile';
import { useMemo, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  useCategories,
  useSeedDefaultCategoriesMutation,
} from '@guallet/api-react';
import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import { AppScreen } from '@/components/layout/AppScreen';
import { buildCategoryPickerTree } from '@/components/category-picker/categoryPicker.utils';
import {
  CategoryCard,
  CategoryState,
  CategoryText,
} from '../components/CategoryUi';
import { CategoryManagementRow } from '../components/CategoryManagementRow';

export default function CategoryListScreen() {
  const { colors, spacing, borderRadius } = useTheme();
  const router = useRouter();
  const { categories, isLoading, isError, isRefetching, refetch, fetchStatus } =
    useCategories();
  const seedMutation = useSeedDefaultCategoriesMutation();
  const [seedError, setSeedError] = useState<string>();
  const [query, setQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const tree = useMemo(
    () => buildCategoryPickerTree(categories, query),
    [categories, query],
  );

  let seedLabel = 'Create default categories';
  if (seedMutation.isPending) seedLabel = 'Creating…';

  async function seed() {
    setSeedError(undefined);
    try {
      await onlineOnly(() => seedMutation.mutateAsync());
    } catch (error) {
      setSeedError(
        changeErrorMessage(error, 'Couldn’t create the categories. Try again.'),
      );
    }
  }
  function edit(id: string) {
    router.push({
      pathname: '/(protected)/categories/[id]',
      params: { id },
    });
  }
  function create(parent?: string) {
    router.push({
      pathname: '/(protected)/categories/new',
      params: { parent },
    });
  }
  function toggle(id: string) {
    setExpandedIds((current) => {
      if (current.includes(id)) return current.filter((value) => value !== id);
      return [...current, id];
    });
  }

  return (
    <AppScreen
      headerTitle="Categories"
      headerOptions={{ headerBackTitle: 'Settings' }}
    >
      <KeyboardAwareScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={colors.accent.primary}
          />
        }
      >
        <CategoryText secondary>Organise your transactions</CategoryText>
        <TextInput
          accessibilityLabel="Search categories"
          placeholder="Search categories"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
        />
        {isLoading && (
          <View
            accessibilityLabel="Loading categories"
            accessibilityState={{ busy: true }}
            style={{ gap: spacing.md }}
          >
            {[0, 1, 2, 3].map((row) => (
              <View
                key={row}
                style={{
                  height: spacing.xxl + spacing.lg,
                  backgroundColor: colors.surface.background.secondary,
                  borderRadius: borderRadius.lg,
                }}
              />
            ))}
          </View>
        )}
        {isError && (
          <CategoryState
            title="Couldn’t load categories"
            body="Check your connection and try again."
            action="Try again"
            onAction={() => void refetch()}
          />
        )}
        {!isError && fetchStatus === 'paused' && (
          <CategoryState
            title="You’re offline"
            body="Categories will refresh when you reconnect."
          />
        )}
        {!isLoading &&
          !isError &&
          fetchStatus !== 'paused' &&
          categories.length === 0 && (
            <CategoryState
              title="No categories yet"
              body="Start with the default categories, or create your own."
              action={seedLabel}
              onAction={() => void seed()}
              error={seedError}
              isPending={seedMutation.isPending}
            />
          )}
        {!isLoading &&
          !isError &&
          categories.length > 0 &&
          tree.length === 0 && (
            <CategoryState
              title="No categories found"
              action="Clear search"
              onAction={() => setQuery('')}
            />
          )}
        {!isLoading &&
          !isError &&
          tree.map(({ category, children }) => {
            const expanded =
              Boolean(query.trim()) || expandedIds.includes(category.id);
            return (
              <View key={category.id}>
                <CategoryCard>
                  <CategoryManagementRow
                    category={category}
                    expanded={expanded}
                    onToggle={() => toggle(category.id)}
                    onEdit={() => edit(category.id)}
                  />
                  {expanded && (
                    <View>
                      {children.map((child) => (
                        <CategoryManagementRow
                          key={child.id}
                          category={child}
                          child
                          onEdit={() => edit(child.id)}
                        />
                      ))}
                      <Button
                        variant="subtle"
                        accessibilityLabel={`Add subcategory to ${category.name}`}
                        onClick={() => create(category.id)}
                      >
                        Add subcategory
                      </Button>
                    </View>
                  )}
                </CategoryCard>
              </View>
            );
          })}
        <View
          style={{
            padding: spacing.md,
            paddingBottom: spacing.md,
            backgroundColor: colors.surface.background.primary,
          }}
        >
          <Button onClick={() => create()}>Create category</Button>
        </View>
      </KeyboardAwareScrollView>
    </AppScreen>
  );
}
