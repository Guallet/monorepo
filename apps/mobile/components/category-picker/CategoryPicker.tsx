import {
  ChevronDownIcon,
  ChevronRightIcon,
  SearchIcon,
  CategoryIcon,
} from '@guallet/luna-mobile/icons';
import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useTheme, BottomSheet } from '@guallet/luna-mobile';
import {
  buildCategoryPickerTree,
  toggleCategorySelection,
  selectedCategoryParentIds,
  type CategoryPickerItem,
} from './categoryPicker.utils';

type CategoryPickerCommonProps = {
  categories: CategoryPickerItem[];
  recentCategoryIds?: string[];
  placeholder?: string;
  allowClear?: boolean;
  clearLabel?: string;
  style?: StyleProp<ViewStyle>;
  bottomSheetStyle?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  categoryRowStyle?: StyleProp<ViewStyle>;
  onCancel?: () => void;
};

type SingleSelectionProps = {
  selectionMode: 'single';
  value: string | null;
  onChange: (value: string | null) => void;
  onConfirm?: never;
};

type MultipleSelectionProps = {
  selectionMode: 'multiple';
  value: string[] | null;
  onChange?: never;
  onConfirm: (values: string[]) => void;
};

export type CategoryPickerProps = CategoryPickerCommonProps &
  (SingleSelectionProps | MultipleSelectionProps);

/** Searchable native category selector with two-level expandable groups. */
export function CategoryPicker(props: Readonly<CategoryPickerProps>) {
  const {
    categories,
    placeholder = 'Choose category',
    style,
    textStyle,
  } = props;
  const { colors, spacing, typography, borderRadius } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const selectedIds = getSelectedIds(props);
  const selectedCategories = categories.filter((category) =>
    selectedIds.includes(category.id),
  );
  const selectedCategory =
    selectedCategories.length === 1 ? selectedCategories[0] : undefined;
  const triggerLabel =
    selectedCategories.length > 1
      ? `${selectedCategories.length} categories selected`
      : (selectedCategory?.name ?? placeholder);

  return (
    <>
      <Pressable
        accessibilityLabel={triggerLabel}
        accessibilityRole="button"
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: colors.surface.background.primary,
            borderColor: colors.surface.border.primary,
            borderRadius: borderRadius.md,
            minHeight: 52,
            opacity: pressed ? 0.72 : 1,
            paddingHorizontal: spacing.md,
          },
          style,
        ]}
      >
        {selectedCategory && (
          <CategoryIcon
            name={selectedCategory.icon}
            color={selectedCategory.colour}
            size={spacing.lg}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        )}
        <Text
          numberOfLines={1}
          style={[
            styles.triggerText,
            {
              color: selectedCategories.length
                ? colors.text.primary
                : colors.text.placeholder,
              fontSize: typography.sizes.md,
            },
            textStyle,
          ]}
        >
          {triggerLabel}
        </Text>
        <ChevronDownIcon color={colors.text.secondary} size={18} />
      </Pressable>

      <CategoryPickerSheet
        {...props}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}

export type CategoryPickerSheetProps = CategoryPickerProps & {
  isOpen: boolean;
  onClose: () => void;
};

/** The sheet of the picker alone, for screens that open it themselves. */
export function CategoryPickerSheet({
  isOpen,
  onClose,
  onCancel,
  ...props
}: Readonly<CategoryPickerSheetProps>) {
  const { colors } = useTheme();
  const [wasOpen, setWasOpen] = useState(false);
  const [openings, setOpenings] = useState(0);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setOpenings(openings + 1);
  }

  function dismiss() {
    // The native sheet also reports the close that follows a selection.
    if (!isOpen) return;
    onClose();
    onCancel?.();
  }

  return (
    <BottomSheet
      containerColor={colors.surface.background.primary}
      contentPadding={0}
      isOpen={isOpen}
      title="Choose category"
      showCloseIcon
      onClose={dismiss}
      snapPoints={['full']}
      testID="category-picker-sheet"
    >
      {/* Every time it opens, it starts from the current selection. */}
      <CategoryPickerContent
        {...props}
        key={openings}
        onCancel={dismiss}
        onClose={onClose}
      />
    </BottomSheet>
  );
}

export type CategoryPickerContentProps = CategoryPickerProps & {
  /** Called after a selection. */
  onClose: () => void;
};

/** The search and the categories, to show inside a sheet. */
export function CategoryPickerContent(
  props: Readonly<CategoryPickerContentProps>,
) {
  const {
    categories,
    recentCategoryIds = [],
    allowClear = false,
    clearLabel = 'Uncategorised',
    bottomSheetStyle,
    categoryRowStyle,
    onCancel,
    onClose,
  } = props;
  const { colors, spacing, typography, borderRadius } = useTheme();
  const [query, setQuery] = useState('');
  const [draftIds, setDraftIds] = useState(() => getSelectedIds(props));
  const [expandedIds, setExpandedIds] = useState(() =>
    selectedCategoryParentIds(categories, draftIds),
  );

  const tree = useMemo(
    () => buildCategoryPickerTree(categories, query),
    [categories, query],
  );
  const recents = recentCategoryIds
    .map((id) => categories.find((category) => category.id === id))
    .filter(
      (category): category is CategoryPickerItem => category !== undefined,
    );

  function toggleSelection(id: string) {
    if (props.selectionMode === 'single') {
      props.onChange(id);
      onClose();
      return;
    }
    setDraftIds((current) => toggleCategorySelection(current, id));
  }

  function toggleExpanded(id: string) {
    setExpandedIds((current) => toggleCategorySelection(current, id));
  }

  function confirmMultipleSelection() {
    if (props.selectionMode !== 'multiple') return;
    props.onConfirm(draftIds);
    onClose();
  }

  function selectionIncludes(id: string) {
    return props.selectionMode === 'single'
      ? props.value === id
      : draftIds.includes(id);
  }

  return (
    <View
      style={[
        styles.sheet,
        {
          backgroundColor: colors.surface.background.primary,
          padding: spacing.lg,
        },
        bottomSheetStyle,
      ]}
    >
      <View
        style={[
          styles.search,
          {
            backgroundColor: colors.surface.background.input,
            borderColor: colors.surface.border.input,
            borderRadius: borderRadius.md,
            marginBottom: spacing.md,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <SearchIcon color={colors.text.secondary} size={18} />
        <TextInput
          accessibilityLabel="Search categories"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setQuery}
          placeholder="Search categories"
          placeholderTextColor={colors.text.placeholder}
          style={{
            color: colors.text.primary,
            flex: 1,
            fontSize: typography.sizes.md,
            paddingVertical: spacing.sm,
          }}
          value={query}
        />
      </View>

      {!query.trim() && recents.length > 0 && (
        <View style={{ marginBottom: spacing.md }}>
          <SectionLabel>Recent</SectionLabel>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm }}
          >
            {recents.map((category) => (
              <RecentCategory
                key={category.id}
                category={category}
                onPress={() => toggleSelection(category.id)}
                selected={selectionIncludes(category.id)}
                selectionMode={props.selectionMode}
              />
            ))}
          </ScrollView>
        </View>
      )}

      <SectionLabel>Categories</SectionLabel>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          gap: spacing.xs,
          paddingBottom: spacing.md,
        }}
        showsVerticalScrollIndicator={false}
        style={styles.categoryList}
      >
        {props.selectionMode === 'single' && allowClear && (
          <Pressable
            accessibilityRole="radio"
            accessibilityLabel={clearLabel}
            accessibilityState={{ checked: props.value === null }}
            onPress={() => {
              props.onChange(null);
              onClose();
            }}
            style={({ pressed }) => [
              styles.clearRow,
              {
                borderColor: colors.surface.border.primary,
                borderRadius: borderRadius.md,
                opacity: pressed ? 0.72 : 1,
              },
            ]}
          >
            <Text
              style={{
                color: colors.text.primary,
                fontSize: typography.sizes.md,
              }}
            >
              {clearLabel}
            </Text>
            <SelectionMark selected={props.value === null} />
          </Pressable>
        )}
        {tree.map(({ category, children }) => {
          const expanded = query.trim()
            ? true
            : expandedIds.includes(category.id);
          return (
            <View key={category.id}>
              <CategoryRow
                category={category}
                expanded={expanded}
                hasChildren={children.length > 0}
                onExpand={() => toggleExpanded(category.id)}
                onSelect={() => toggleSelection(category.id)}
                selected={selectionIncludes(category.id)}
                selectionMode={props.selectionMode}
                rowStyle={categoryRowStyle}
              />
              {expanded &&
                children.map((child) => (
                  <CategoryRow
                    key={child.id}
                    category={child}
                    indented
                    onSelect={() => toggleSelection(child.id)}
                    selected={selectionIncludes(child.id)}
                    selectionMode={props.selectionMode}
                    rowStyle={categoryRowStyle}
                  />
                ))}
            </View>
          );
        })}
        {tree.length === 0 && (
          <Text
            style={{
              color: colors.text.secondary,
              fontSize: typography.sizes.sm,
              paddingVertical: spacing.md,
            }}
          >
            No categories found.
          </Text>
        )}
      </ScrollView>

      {props.selectionMode === 'multiple' && (
        <View
          style={[styles.actions, { gap: spacing.sm, marginTop: spacing.sm }]}
        >
          <ActionButton label="Cancel" onPress={() => onCancel?.()} secondary />
          <ActionButton
            label="Done"
            onPress={confirmMultipleSelection}
            secondary={false}
          />
        </View>
      )}
    </View>
  );
}

function getSelectedIds(props: Readonly<CategoryPickerProps>): string[] {
  if (props.selectionMode === 'multiple') return props.value ?? [];
  return props.value ? [props.value] : [];
}

function SectionLabel({ children }: Readonly<{ children: string }>) {
  const { colors, spacing, typography } = useTheme();
  return (
    <Text
      style={{
        color: colors.text.secondary,
        fontSize: typography.sizes.xs,
        fontWeight: '700',
        letterSpacing: 0.7,
        marginBottom: spacing.xs,
        textTransform: 'uppercase',
      }}
    >
      {children}
    </Text>
  );
}

function RecentCategory({
  category,
  onPress,
  selected,
  selectionMode,
}: Readonly<{
  category: CategoryPickerItem;
  onPress: () => void;
  selected: boolean;
  selectionMode: 'single' | 'multiple';
}>) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  return (
    <Pressable
      accessibilityRole={selectionMode === 'single' ? 'radio' : 'checkbox'}
      accessibilityLabel={category.name}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.recent,
        {
          borderColor: colors.surface.border.primary,
          borderRadius: borderRadius.md,
          opacity: pressed ? 0.72 : 1,
          padding: spacing.sm,
        },
      ]}
    >
      <CategoryIcon
        name={category.icon}
        color={colors.text.primary}
        size={20}
      />
      <Text
        numberOfLines={1}
        style={{ color: colors.text.primary, fontSize: typography.sizes.sm }}
      >
        {category.name}
      </Text>
    </Pressable>
  );
}

function CategoryRow({
  category,
  selected,
  onSelect,
  hasChildren = false,
  expanded = false,
  onExpand,
  indented = false,
  rowStyle,
  selectionMode,
}: Readonly<{
  category: CategoryPickerItem;
  selected: boolean;
  onSelect: () => void;
  hasChildren?: boolean;
  expanded?: boolean;
  onExpand?: () => void;
  indented?: boolean;
  rowStyle?: StyleProp<ViewStyle>;
  selectionMode: 'single' | 'multiple';
}>) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: selected
            ? colors.button.secondary.default
            : colors.surface.background.primary,
          borderColor: selected
            ? colors.accent.primary
            : colors.surface.border.primary,
          borderRadius: borderRadius.md,
          marginLeft: indented ? spacing.lg : 0,
          minHeight: 54,
          paddingLeft: spacing.sm,
        },
        rowStyle,
      ]}
    >
      <Pressable
        accessibilityRole={selectionMode === 'single' ? 'radio' : 'checkbox'}
        accessibilityLabel={category.name}
        accessibilityState={{ checked: selected }}
        onPress={onSelect}
        style={({ pressed }) => [
          styles.rowSelect,
          { opacity: pressed ? 0.72 : 1 },
        ]}
      >
        <View
          style={[
            styles.iconBubble,
            {
              backgroundColor:
                category.colour || colors.button.secondary.default,
              borderRadius: borderRadius.lg,
            },
          ]}
        >
          <CategoryIcon
            name={category.icon}
            color={colors.text.primary}
            size={18}
          />
        </View>
        <Text
          numberOfLines={1}
          style={{
            color: colors.text.primary,
            flex: 1,
            fontSize: typography.sizes.md,
          }}
        >
          {category.name}
        </Text>
        <SelectionMark selected={selected} />
      </Pressable>
      {hasChildren && onExpand && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${category.name}`}
          accessibilityState={{ expanded }}
          hitSlop={6}
          onPress={onExpand}
          style={styles.expandButton}
        >
          {expanded ? (
            <ChevronDownIcon color={colors.text.secondary} size={18} />
          ) : (
            <ChevronRightIcon color={colors.text.secondary} size={18} />
          )}
        </Pressable>
      )}
    </View>
  );
}

function SelectionMark({ selected }: Readonly<{ selected: boolean }>) {
  const { colors, typography, borderRadius } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      style={[
        styles.selectionMark,
        {
          backgroundColor: selected
            ? colors.accent.primary
            : colors.surface.background.primary,
          borderColor: selected
            ? colors.accent.primary
            : colors.surface.border.primary,
          borderRadius: borderRadius.lg,
        },
      ]}
    >
      {selected && (
        <Text
          style={{
            color: colors.button.onPrimary.default,
            fontSize: typography.sizes.xs,
            fontWeight: '700',
          }}
        >
          ✓
        </Text>
      )}
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  secondary,
}: Readonly<{ label: string; onPress: () => void; secondary: boolean }>) {
  const { colors, typography, borderRadius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        {
          backgroundColor: secondary
            ? colors.surface.background.primary
            : colors.accent.primary,
          borderColor: secondary
            ? colors.surface.border.primary
            : colors.accent.primary,
          borderRadius: borderRadius.md,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <Text
        style={{
          color: secondary
            ? colors.text.primary
            : colors.button.onPrimary.default,
          fontSize: typography.sizes.md,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  trigger: {
    alignItems: 'center',
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
  },
  triggerText: {
    flex: 1,
  },
  sheet: {
    flex: 1,
  },
  search: {
    alignItems: 'center',
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 52,
  },
  categoryList: {
    flex: 1,
  },
  row: {
    alignItems: 'center',
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  rowSelect: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 52,
  },
  iconBubble: {
    alignItems: 'center',
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  selectionMark: {
    alignItems: 'center',
    borderWidth: 1.5,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  expandButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    width: 42,
  },
  recent: {
    alignItems: 'center',
    borderWidth: 1,
    gap: 6,
    minWidth: 84,
  },
  clearRow: {
    alignItems: 'center',
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: 12,
  },
  actions: {
    flexDirection: 'row',
  },
  action: {
    alignItems: 'center',
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 50,
  },
});
