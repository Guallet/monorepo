import {
  BottomSheet,
  Button,
  Stack,
  TextInput,
  useTheme,
} from '@guallet/luna-mobile';
import { useForm } from '@tanstack/react-form';
import { Text } from 'react-native';
import { z } from 'zod';
import { useQuickSave } from '../useQuickSave';

interface NotesSheetProps {
  transaction: { id: string; description: string; notes: string | null } | null;
  isOpen: boolean;
  onClose: () => void;
}

export function NotesSheet({
  transaction,
  isOpen,
  onClose,
}: Readonly<NotesSheetProps>) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      showCloseIcon
      title="Edit notes"
    >
      {isOpen && transaction && (
        <NotesForm transaction={transaction} onSaved={onClose} />
      )}
    </BottomSheet>
  );
}

function NotesForm({
  transaction,
  onSaved,
}: Readonly<{
  transaction: NonNullable<NotesSheetProps['transaction']>;
  onSaved: () => void;
}>) {
  const { colors, spacing, typography } = useTheme();
  const save = useQuickSave();
  const form = useForm({
    defaultValues: { notes: transaction.notes ?? '' },
    validators: { onSubmit: z.object({ notes: z.string() }) },
    onSubmit: async ({ value }) => {
      const notes = value.notes.trim() || null;
      if (await save(transaction.id, { notes }, 'Notes saved')) onSaved();
    },
  });

  return (
    <Stack gap={spacing.sm}>
      <Text
        numberOfLines={2}
        style={{ color: colors.text.secondary, fontSize: typography.sizes.sm }}
      >
        {transaction.description}
      </Text>
      <form.Field name="notes">
        {(field) => (
          <TextInput
            accessibilityLabel="Notes"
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
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => {
          let label = 'Save notes';
          if (isSubmitting) label = 'Saving…';
          return (
            <Button
              disabled={isSubmitting}
              onClick={() => {
                if (!form.state.isSubmitting) void form.handleSubmit();
              }}
            >
              {label}
            </Button>
          );
        }}
      </form.Subscribe>
    </Stack>
  );
}
