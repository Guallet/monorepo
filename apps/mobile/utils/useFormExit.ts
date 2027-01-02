import { useEffect, useEffectEvent, useState } from 'react';
import { useDiscardPrompt } from './useDiscardPrompt';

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
  const [isDone, setIsDone] = useState(false);
  const close = useEffectEvent(onClose);

  useDiscardPrompt({
    isDirty: !isDone && isDirty,
    isPending: !isDone && isPending,
  });

  // Only after the render that lets the screen go.
  useEffect(() => {
    if (isDone) close();
  }, [isDone]);

  return () => setIsDone(true);
}
