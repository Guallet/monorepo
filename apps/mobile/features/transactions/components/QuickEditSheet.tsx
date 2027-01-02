import { CategoryPickerContent } from '@/components/category-picker/CategoryPicker';
import type { CategoryPickerItem } from '@/components/category-picker/categoryPicker.utils';
import type { Transaction } from '@guallet/api-react';
import {
  BottomSheet,
  Button,
  Stack,
  TextInput,
  useTheme,
  useToast,
} from '@guallet/luna-mobile';
import { useForm, useSelector } from '@tanstack/react-form';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const save = useQuickSave();
  const [field, setField] = useState<'category' | 'notes'>('category');
  const [error, setError] = useState<string | null>(null);
  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  // The form is here to keep what the user wrote while the categories show.
  const initialNotes = transaction.notes ?? '';
  const form = useForm({
    defaultValues: {
      // Null until the user chooses one, which can be none.
      category: null as { id: string | null } | null,
      notes: initialNotes,
    },
    validators: {
      onSubmit: z.object({
        category: z.object({ id: z.string().nullable() }).nullable(),
        notes: z.string(),
      }),
    },
    onSubmit: async ({ value }) => {
      setError(null);
      const notes = value.notes.trim() || null;
      let request: Parameters<typeof save>[1] = { notes };
      let message = 'Notes saved';
      if (value.category) {
        request = { categoryId: value.category.id, notes };
        message = 'Category and notes saved';
      }
      const isSaved = await save(transaction.id, request, message, (text) => {
        if (isOpen.current) setError(text);
        else toast.error(text);
      });
      if (isSaved && isOpen.current) onClose();
    },
  });
  const chosen = useSelector(form.store, ({ values }) => values.category);
  const isSubmitting = useSelector(form.store, (state) => state.isSubmitting);
  const selectedId = (chosen ?? { id: transaction.categoryId }).id ?? null;

  function chooseCategory(id: string | null) {
    if (form.state.isSubmitting) return;
    if (form.state.values.notes === initialNotes) {
      onClose();
      if (!chosen && id === selectedId) return;
      void save(transaction.id, { categoryId: id }, 'Category saved');
      return;
    }
    // Closing would lose the notes, so both are saved first.
    form.setFieldValue('category', { id });
    setField('notes');
    void form.handleSubmit();
  }

  return (
    <View style={styles.fill}>
      <View
        style={[
          styles.tabs,
          { gap: spacing.sm, paddingHorizontal: spacing.lg },
        ]}
      >
        <TabButton
          // Choosing one closes the sheet, and the notes may fail to save.
          disabled={isSubmitting}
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
      {error && (
        <Text
          accessibilityRole="alert"
          style={{
            color: colors.status.error,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
          }}
        >
          {error}
        </Text>
      )}
      {field === 'category' && (
        <CategoryPickerContent
          allowClear
          categories={categories}
          onChange={chooseCategory}
          // Choosing a category decides itself whether to close.
          onClose={() => {}}
          selectionMode="single"
          value={selectedId}
        />
      )}
      {field === 'notes' && (
        <View style={{ padding: spacing.lg }}>
          <Stack gap={spacing.sm}>
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(isSubmitting) => {
                let label = 'Save notes';
                if (isSubmitting) label = 'Saving…';
                return (
                  <>
                    <form.Field name="notes">
                      {(input) => (
                        <TextInput
                          accessibilityLabel="Notes"
                          // What is typed while it saves would be lost.
                          disabled={isSubmitting}
                          multiline
                          numberOfLines={3}
                          onBlur={input.handleBlur}
                          onChangeText={input.handleChange}
                          placeholder="Add a note"
                          style={{ minHeight: spacing.xxl * 2 }}
                          textAlignVertical="top"
                          value={input.state.value}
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
      )}
    </View>
  );
}

function TabButton({
  disabled = false,
  label,
  selected,
  onPress,
}: Readonly<{
  disabled?: boolean;
  label: string;
  selected: boolean;
  onPress: () => void;
}>) {
  let variant: 'filled' | 'outline' = 'outline';
  if (selected) variant = 'filled';
  return (
    <Button
      disabled={disabled}
      onClick={onPress}
      selected={selected}
      style={styles.fill}
      variant={variant}
    >
      {label}
    </Button>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: 'row' },
});
