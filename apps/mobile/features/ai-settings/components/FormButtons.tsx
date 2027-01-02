import { InstitutionButton } from '@/features/institutions/components/InstitutionUi';
import { useAlert, useTheme } from '@guallet/luna-mobile';
import { Keyboard, Text } from 'react-native';

interface FormButtonsProps {
  submitLabel: string;
  submittingLabel?: string;
  isSubmitting: boolean;
  onSubmit: () => void;
  /** Without it there is nothing to delete yet. */
  deletion?: {
    label: string;
    title: string;
    message: string;
    isPending: boolean;
    onConfirm: () => void;
  };
}

export function FormButtons({
  submitLabel,
  submittingLabel = 'Saving…',
  isSubmitting,
  onSubmit,
  deletion,
}: Readonly<FormButtonsProps>) {
  const { colors } = useTheme();
  const showAlert = useAlert();
  const isBusy = isSubmitting || Boolean(deletion?.isPending);
  let label = submitLabel;
  if (isSubmitting) label = submittingLabel;
  let deleteLabel = deletion?.label;
  if (deletion?.isPending) deleteLabel = 'Deleting…';

  function confirmDeletion() {
    if (!deletion) return;
    Keyboard.dismiss();
    showAlert({
      title: deletion.title,
      message: deletion.message,
      actions: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: deletion.onConfirm },
      ],
    });
  }

  return (
    <>
      <InstitutionButton disabled={isBusy} onClick={onSubmit}>
        {label}
      </InstitutionButton>
      {deletion && (
        <InstitutionButton
          disabled={isBusy}
          onClick={confirmDeletion}
          variant="subtle"
        >
          <Text style={{ color: colors.status.error }}>{deleteLabel}</Text>
        </InstitutionButton>
      )}
    </>
  );
}
