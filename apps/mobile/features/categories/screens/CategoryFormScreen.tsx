import { changeErrorMessage, onlineOnly } from '@/utils/onlineOnly';
import { withSentFields } from '@/utils/sentFields';
import { useDiscardPrompt } from '@/utils/useDiscardPrompt';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCategories, useCategoryMutations } from '@guallet/api-react';
import {
  BottomSheet,
  Button,
  ColorPicker,
  IconPicker,
  TextInput,
  useTheme,
} from '@guallet/luna-mobile';
import { CategoryIcon, DeleteIcon } from '@guallet/luna-mobile/icons';
import { AppScreen } from '@/components/layout/AppScreen';
import { CategoryPicker } from '@/components/category-picker/CategoryPicker';
import {
  categoryChanges,
  categoryForm,
  categoryFormChanged,
  eligibleCategoryParents,
  type CategoryForm,
} from '../categoryForm';
import {
  CategoryCard,
  CategoryState,
  CategoryText,
} from '../components/CategoryUi';
import { categoryErrorMessage } from '../categoryErrors';
import { revalidateLogic, useForm, useStore } from '@tanstack/react-form';
import { z } from 'zod';

function categoryHasChildren(
  categories: ReadonlyArray<{ parentId: string | null }>,
  categoryId?: string,
) {
  if (!categoryId) return false;
  return categories.some((item) => item.parentId === categoryId);
}

function formLabels(isEdit: boolean, isPending: boolean, isDeleting: boolean) {
  const labels = {
    title: 'Create category',
    save: 'Create category',
    delete: 'Delete category',
  };
  if (isEdit) {
    labels.title = 'Edit category';
    labels.save = 'Save changes';
  }
  if (isPending) labels.save = 'Saving…';
  if (isDeleting) labels.delete = 'Deleting…';
  return labels;
}

export default function CategoryFormScreen({
  categoryId,
  initialParentId,
}: Readonly<{ categoryId?: string; initialParentId?: string }>) {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { categories, isLoading, isError, refetch } = useCategories();
  const {
    createCategoryMutation,
    updateCategoryMutation,
    deleteCategoryMutation,
  } = useCategoryMutations();
  const category = categories.find((item) => item.id === categoryId);
  // The form keeps what it loaded first: a later refetch must not change it.
  const [loadedCategory, setLoadedCategory] = useState(category);
  if (category && category.id !== loadedCategory?.id) {
    setLoadedCategory(category);
  }
  let initialForm: CategoryForm = {
    name: '',
    parentId: initialParentId ?? null,
    icon: 'IconTag',
    colour: colors.accent.primary,
  };
  if (loadedCategory) initialForm = categoryForm(loadedCategory);
  const [saveError, setSaveError] = useState<string | null>(null);
  // What a failed save sent: it may still have been stored.
  const [sentFields, setSentFields] = useState<(keyof CategoryForm)[]>([]);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showDelete, setShowDelete] = useState(false);
  const [completed, setCompleted] = useState(false);
  const submission = useRef(false);
  const pending =
    createCategoryMutation.isPending ||
    updateCategoryMutation.isPending ||
    deleteCategoryMutation.isPending;
  let formPointerEvents: 'none' | 'auto' = 'auto';
  if (pending) formPointerEvents = 'none';
  const hasChildren = categoryHasChildren(categories, categoryId);
  const parents = eligibleCategoryParents(categories, categoryId);
  const schema = z.object({
    name: z.string().trim().min(1, 'Enter a category name.'),
    parentId: z.string().nullable(),
    icon: categoryId ? z.string() : z.string().min(1, 'Select an icon.'),
    colour: categoryId ? z.string() : z.string().min(1, 'Select a colour.'),
  });
  const form = useForm({
    // Unlike form.reset(), these stay after the next render.
    defaultValues: initialForm,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: schema },
    listeners: { onChange: () => setSaveError(null) },
    onSubmit: async ({ value }) => {
      if (submission.current || !ready) return;
      submission.current = true;
      Keyboard.dismiss();
      setSaveError(null);
      const category = { ...value, name: value.name.trim() };
      let changes: Partial<CategoryForm> = {};
      if (categoryId) {
        changes = withSentFields(
          categoryChanges(value, initialForm),
          category,
          sentFields,
        );
      }
      try {
        await onlineOnly(async () => {
          if (categoryId) {
            await updateCategoryMutation.mutateAsync({
              id: categoryId,
              request: changes,
            });
          } else {
            await createCategoryMutation.mutateAsync({ request: category });
          }
        });
        setCompleted(true);
      } catch (error) {
        setSentFields(Object.keys(changes) as typeof sentFields);
        setSaveError(
          changeErrorMessage(error, categoryErrorMessage(error, 'save')),
        );
      } finally {
        submission.current = false;
      }
    },
  });
  const values = useStore(form.store, (state) => state.values);
  const dirty = categoryFormChanged(values, initialForm);
  const canSave = !categoryId || dirty || sentFields.length > 0;
  const ready = !isLoading && !isError && (!categoryId || Boolean(category));
  const labels = formLabels(
    Boolean(categoryId),
    pending,
    deleteCategoryMutation.isPending,
  );
  const title = labels.title;
  let previewName = values.name.trim();
  if (!previewName) previewName = 'Category preview';
  let keyboardBehavior: 'padding' | 'height' = 'height';
  if (Platform.OS === 'ios') keyboardBehavior = 'padding';

  useDiscardPrompt({
    isDirty: !completed && dirty,
    isPending: !completed && pending,
  });

  useEffect(() => {
    if (completed) router.back();
  }, [completed, router]);

  function closeDelete() {
    setShowDelete(false);
  }

  async function remove() {
    if (!categoryId || hasChildren || submission.current) return;
    submission.current = true;
    setDeleteError(null);
    try {
      await onlineOnly(() =>
        deleteCategoryMutation.mutateAsync({ id: categoryId }),
      );
      setShowDelete(false);
      setCompleted(true);
    } catch (error) {
      setShowDelete(true);
      setDeleteError(
        changeErrorMessage(error, categoryErrorMessage(error, 'delete')),
      );
    } finally {
      submission.current = false;
    }
  }

  if (isLoading)
    return (
      <AppScreen headerTitle={title}>
        <View
          style={[styles.loading, { padding: spacing.lg }]}
          accessibilityState={{ busy: true }}
        >
          <ActivityIndicator color={colors.accent.primary} />
          <CategoryText>Loading categories…</CategoryText>
        </View>
      </AppScreen>
    );
  if (isError)
    return (
      <AppScreen headerTitle={title}>
        <View style={{ padding: spacing.md }}>
          <CategoryState
            title="Couldn’t load categories"
            action="Try again"
            onAction={() => void refetch()}
          />
        </View>
      </AppScreen>
    );
  if (categoryId && !category && !pending && !completed)
    return (
      <AppScreen headerTitle={title}>
        <View style={{ padding: spacing.md }}>
          <CategoryState
            title="Category not found"
            body="It may have been deleted."
            action="Back to categories"
            onAction={() => router.back()}
          />
        </View>
      </AppScreen>
    );

  return (
    <AppScreen
      headerTitle={title}
      headerOptions={{ headerBackTitle: 'Categories' }}
    >
      <KeyboardAvoidingView
        behavior={keyboardBehavior}
        style={styles.flex}
        keyboardVerticalOffset={insets.top + 44}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: spacing.md, gap: spacing.lg }}
        >
          <CategoryCard>
            <View style={{ alignItems: 'center', gap: spacing.md }}>
              <CategoryIcon
                name={values.icon}
                color={values.colour || colors.accent.primary}
                size={spacing.xxl}
                accessibilityElementsHidden
                importantForAccessibility="no"
              />
              <CategoryText heading>{previewName}</CategoryText>
            </View>
          </CategoryCard>
          <View pointerEvents={formPointerEvents} style={{ gap: spacing.md }}>
            <form.Field name="name">
              {(field) => (
                <TextInput
                  label="Name"
                  accessibilityLabel="Category name"
                  accessibilityHint={field.state.meta.errors[0]?.message}
                  disabled={pending}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChangeText={field.handleChange}
                  error={field.state.meta.errors[0]?.message}
                  placeholder="e.g. Groceries"
                  returnKeyType="done"
                  onSubmitEditing={() => {
                    if (!form.state.isSubmitting) void form.handleSubmit();
                  }}
                />
              )}
            </form.Field>
            <CategoryText>Parent category</CategoryText>
            {!hasChildren && (
              <CategoryPicker
                selectionMode="single"
                categories={parents}
                value={values.parentId}
                onChange={(parentId) =>
                  form.setFieldValue('parentId', parentId)
                }
                allowClear
                clearLabel="None"
                placeholder="None"
              />
            )}
            {hasChildren && (
              <CategoryText secondary>
                None — move the subcategories first to choose a parent.
              </CategoryText>
            )}
            {!hasChildren && (
              <CategoryText secondary>
                Choose None for a top-level category.
              </CategoryText>
            )}
            <form.Field name="icon">
              {(field) => (
                <>
                  <CategoryText>Icon</CategoryText>
                  <IconPicker
                    value={field.state.value}
                    onChange={field.handleChange}
                  />
                  {field.state.meta.errors[0]?.message && (
                    <CategoryText error>
                      {field.state.meta.errors[0]?.message}
                    </CategoryText>
                  )}
                </>
              )}
            </form.Field>
            <form.Field name="colour">
              {(field) => (
                <>
                  <CategoryText>Colour</CategoryText>
                  <ColorPicker
                    value={field.state.value}
                    onChange={field.handleChange}
                    colors={[
                      ...new Set(
                        [
                          colors.accent.primary,
                          colors.accent.bright,
                          colors.accent.aqua,
                          colors.support.primary,
                          colors.support.dark,
                          colors.neutral.darkGrey,
                          colors.neutral.midGrey,
                          values.colour,
                        ].filter(Boolean),
                      ),
                    ]}
                  />
                  {field.state.meta.errors[0]?.message && (
                    <CategoryText error>
                      {field.state.meta.errors[0]?.message}
                    </CategoryText>
                  )}
                </>
              )}
            </form.Field>
          </View>
          {categoryId && (
            <CategoryText secondary>
              Changes apply to existing transactions.
            </CategoryText>
          )}
          {saveError && <CategoryText error>{saveError}</CategoryText>}
        </ScrollView>
        <View
          style={{
            padding: spacing.md,
            paddingBottom: Math.max(insets.bottom, spacing.md),
            gap: spacing.sm,
            backgroundColor: colors.surface.background.primary,
          }}
        >
          <form.Subscribe
            selector={(state) => [state.canSubmit, state.isSubmitting] as const}
          >
            {([canSubmit, isSubmitting]) => (
              <Button
                disabled={
                  !canSubmit || !ready || !canSave || isSubmitting || pending
                }
                onClick={() => {
                  if (!form.state.isSubmitting) void form.handleSubmit();
                }}
              >
                {isSubmitting ? 'Saving…' : labels.save}
              </Button>
            )}
          </form.Subscribe>
          {categoryId && (
            <Button
              variant="subtle"
              disabled={pending}
              onClick={() => {
                Keyboard.dismiss();
                setDeleteError(null);
                setShowDelete(true);
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                }}
              >
                <DeleteIcon
                  color={colors.status.error}
                  size={spacing.lg}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                />
                <NativeText style={{ color: colors.status.error }}>
                  Delete category
                </NativeText>
              </View>
            </Button>
          )}
        </View>
      </KeyboardAvoidingView>
      <BottomSheet
        isOpen={showDelete}
        title="Delete category?"
        showCloseIcon={!pending}
        onClose={closeDelete}
      >
        <ScrollView
          contentContainerStyle={{
            padding: spacing.md,
            gap: spacing.md,
            paddingBottom: Math.max(insets.bottom, spacing.md),
          }}
        >
          <View style={{ alignItems: 'center', gap: spacing.md }}>
            <CategoryIcon
              name={category?.icon}
              color={category?.colour || colors.accent.primary}
              size={spacing.xxl}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
            <CategoryText heading>{category?.name}</CategoryText>
          </View>
          {hasChildren && (
            <CategoryText>
              Move or delete the subcategories in this category first.
            </CategoryText>
          )}
          {!hasChildren && (
            <>
              <CategoryText>
                Transactions in this category will become uncategorised. Your
                transactions will be kept.
              </CategoryText>
              <CategoryText secondary>This cannot be undone.</CategoryText>
              {deleteError && <CategoryText error>{deleteError}</CategoryText>}
              <Button
                disabled={pending}
                onClick={() => void remove()}
                style={{ backgroundColor: colors.status.error }}
              >
                <View accessibilityState={{ busy: pending }}>
                  <DeleteButtonText label={labels.delete} />
                </View>
              </Button>
            </>
          )}
          <Button variant="outline" disabled={pending} onClick={closeDelete}>
            Keep category
          </Button>
        </ScrollView>
      </BottomSheet>
    </AppScreen>
  );
}

function DeleteButtonText({ label }: Readonly<{ label: string }>) {
  const { colors, typography } = useTheme();
  return (
    <NativeText
      style={{
        color: colors.text.inverse,
        fontSize: typography.sizes.md,
        fontWeight: '600',
      }}
    >
      {label}
    </NativeText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { alignItems: 'center' },
});
