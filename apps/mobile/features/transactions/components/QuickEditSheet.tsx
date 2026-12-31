import { CategoryPickerContent } from '@/components/category-picker/CategoryPicker';
import type { CategoryPickerItem } from '@/components/category-picker/categoryPicker.utils';
import type { Transaction } from '@guallet/api-react';
import {
  BottomSheet,
  Button,
  Stack,
  TextInput,
  useTheme,
} from '@guallet/luna-mobile';
import { useForm } from '@tanstack/react-form';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { useQuickSave } from '../useQuickSave';

interface QuickEditSheetProps {
  categories: CategoryPickerItem[];
  /** The transaction to change. Null closes the sheet. */
  transaction: Transaction | null;
  onClose: () => void;
}

/** Changes the category or the notes of a transaction from a list. */
export function QuickEditSheet({
  categories,
  transaction,
  onClose,
}: Readonly<QuickEditSheetProps>) {
  const { colors } = useTheme();
  return (
    <BottomSheet
      containerColor={colors.surface.background.primary}
      contentPadding={0}
      isOpen={transaction !== null}
      onClose={onClose}
      showCloseIcon
      snapPoints={['full']}
      title={transaction?.description || 'Transaction'}
    >
      {transaction && (
        <QuickEdit
          key={transaction.id}
          categories={categories}
          onClose={onClose}
          transaction={transaction}
        />
      )}
    </BottomSheet>
  );
}

function QuickEdit({
  categories,
  transaction,
  onClose,
}: Readonly<QuickEditSheetProps & { transaction: Transaction }>) {
  const { spacing } = useTheme();
  const save = useQuickSave();
  const [field, setField] = useState<'category' | 'notes'>('category');

  return (
    <View style={styles.fill}>
      <View
        style={[
          styles.tabs,
          { gap: spacing.sm, paddingHorizontal: spacing.lg },
        ]}
      >
        <TabButton
          label="Category"
          selected={field === 'category'}
          onPress={() => setField('category')}
        />
        <TabButton
          label="Notes"
          selected={field === 'notes'}
          onPress={() => setField('notes')}
        />
      </View>
      {field === 'category' && (
        <CategoryPickerContent
          allowClear
          categories={categories}
          onChange={(categoryId) => {
            if (categoryId === transaction.categoryId) return;
            void save(transaction.id, { categoryId }, 'Category saved');
          }}
          onClose={onClose}
          selectionMode="single"
          value={transaction.categoryId}
        />
      )}
      <NotesForm
        isShown={field === 'notes'}
        onSaved={onClose}
        transaction={transaction}
      />
    </View>
  );
}

function TabButton({
  label,
  selected,
  onPress,
}: Readonly<{ label: string; selected: boolean; onPress: () => void }>) {
  let variant: 'filled' | 'outline' = 'outline';
  if (selected) variant = 'filled';
  return (
    <Button
      onClick={onPress}
      selected={selected}
      style={styles.fill}
      variant={variant}
    >
      {label}
    </Button>
  );
}

/** It stays mounted while it's hidden, to keep what the user wrote. */
function NotesForm({
  isShown,
  transaction,
  onSaved,
}: Readonly<{
  isShown: boolean;
  transaction: Transaction;
  onSaved: () => void;
}>) {
  const { spacing } = useTheme();
  const save = useQuickSave();
  const isShownNow = useRef(isShown);
  useEffect(() => {
    isShownNow.current = isShown;
    return () => {
      isShownNow.current = false;
    };
  }, [isShown]);
  const form = useForm({
    defaultValues: { notes: transaction.notes ?? '' },
    validators: { onSubmit: z.object({ notes: z.string() }) },
    onSubmit: async ({ value }) => {
      const notes = value.notes.trim() || null;
      const isSaved = await save(transaction.id, { notes }, 'Notes saved');
      // The user can have closed it, or gone to the categories.
      if (isSaved && isShownNow.current) onSaved();
    },
  });

  return (
    <View style={[{ padding: spacing.lg }, !isShown && styles.hidden]}>
      <Stack gap={spacing.sm}>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => {
            let label = 'Save notes';
            if (isSubmitting) label = 'Saving…';
            return (
              <>
                <form.Field name="notes">
                  {(field) => (
                    <TextInput
                      accessibilityLabel="Notes"
                      // What is typed while it saves would be lost.
                      disabled={isSubmitting}
                      multiline
                      numberOfLines={3}
                      onBlur={field.handleBlur}
                      onChangeText={field.handleChange}
                      placeholder="Add a note"
                      style={{ minHeight: spacing.xxl * 2 }}
                      textAlignVertical="top"
                      value={field.state.value}
                    />
                  )}
                </form.Field>
                <Button
                  disabled={isSubmitting}
                  onClick={() => {
                    if (!form.state.isSubmitting) void form.handleSubmit();
                  }}
                >
                  {label}
                </Button>
              </>
            );
          }}
        </form.Subscribe>
      </Stack>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  tabs: { flexDirection: 'row' },
});
