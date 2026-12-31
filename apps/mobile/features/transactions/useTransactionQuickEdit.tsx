import { CategoryPickerSheet } from '@/components/category-picker/CategoryPicker';
import type { CategoryPickerItem } from '@/components/category-picker/categoryPicker.utils';
import type { Transaction } from '@guallet/api-react';
import { useAlert } from '@guallet/luna-mobile';
import { useState } from 'react';
import { NotesSheet } from './components/NotesSheet';
import { useQuickSave } from './useQuickSave';

/** Changes the category or the notes of a transaction without leaving a list. */
export function useTransactionQuickEdit(categories: CategoryPickerItem[]) {
  const showAlert = useAlert();
  const save = useQuickSave();
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [field, setField] = useState<'category' | 'notes' | null>(null);

  function openQuickEdit(target: Transaction) {
    const edit = (name: 'category' | 'notes') => () => {
      setTransaction(target);
      setField(name);
    };
    showAlert({
      title: target.description || 'Transaction',
      actions: [
        { text: 'Change category', onPress: edit('category') },
        { text: 'Edit notes', onPress: edit('notes') },
        { text: 'Cancel', style: 'cancel' },
      ],
    });
  }

  const close = () => setField(null);
  const quickEditSheets = (
    <>
      <CategoryPickerSheet
        allowClear
        categories={categories}
        isOpen={field === 'category'}
        onChange={(categoryId) => {
          if (!transaction || categoryId === transaction.categoryId) return;
          void save(transaction.id, { categoryId }, 'Category saved');
        }}
        onClose={close}
        selectionMode="single"
        value={transaction?.categoryId ?? null}
      />
      <NotesSheet
        isOpen={field === 'notes'}
        onClose={close}
        transaction={transaction}
      />
    </>
  );

  return { openQuickEdit, quickEditSheets };
}
