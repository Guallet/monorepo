import { useAlert } from '@guallet/luna-mobile';
import { useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { useEffect, useEffectEvent, useState } from 'react';

interface FormExitOptions {
  /** There are changes to lose. */
  isDirty: boolean;
  /** The form is saving or deleting. */
  isPending: boolean;
  /** Goes to where the user came from. */
  onClose: () => void;
}

/**
 * Holds the screen of a form while it saves, and asks before losing changes.
 * Call the returned function once saved: it closes this screen, and can't
 * close another one because the user can't have left.
 */
export function useFormExit({
  isDirty,
  isPending,
  onClose,
}: FormExitOptions): () => void {
  const navigation = useNavigation();
  const showAlert = useAlert();
  const [isDone, setIsDone] = useState(false);
  const close = useEffectEvent(onClose);

  usePreventRemove(!isDone && (isDirty || isPending), ({ data }) => {
    if (isPending) return;
    showAlert({
      title: 'Discard changes?',
      message: 'Your unsaved changes will be lost.',
      actions: [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard changes',
          style: 'destructive',
          onPress: () => navigation.dispatch(data.action),
        },
      ],
    });
  });

  // Only after the render that lets the screen go.
  useEffect(() => {
    if (isDone) close();
  }, [isDone]);

  return () => setIsDone(true);
}
