import { useAlert } from '@guallet/luna-mobile';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useState } from 'react';

interface DiscardPromptOptions {
  /** There are changes to lose. */
  isDirty: boolean;
  /** The form is saving or deleting, so the user can't leave. */
  isPending?: boolean;
}

/** Holds the screen of a form while it saves, and asks before losing changes. */
export function useDiscardPrompt({
  isDirty,
  isPending = false,
}: DiscardPromptOptions): void {
  const showAlert = useAlert();
  const [isDiscarded, setIsDiscarded] = useState(false);

  usePreventRemove(!isDiscarded && (isDirty || isPending), ({ repeat }) => {
    if (isPending) return;
    showAlert({
      title: 'Discard changes?',
      message: 'Your unsaved changes will be lost.',
      actions: [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard changes',
          style: 'destructive',
          onPress: () => {
            setIsDiscarded(true);
            // Dispatching the action again would only ask again.
            repeat();
          },
        },
      ],
    });
  });
}
