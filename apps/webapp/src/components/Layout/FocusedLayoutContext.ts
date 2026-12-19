import { createContext, useContext, useLayoutEffect } from 'react';

type SetFocused = (focused: boolean) => void;

/**
 * Lets a screen ask the app shell to hide its sidebar and top bar, so the
 * screen fills the window. Form screens use it through `useFocusedLayout`.
 */
export const FocusedLayoutContext = createContext<SetFocused>(() => {});

/** Hides the app shell's navigation while the calling screen is mounted. */
export function useFocusedLayout() {
  const setFocused = useContext(FocusedLayoutContext);

  useLayoutEffect(() => {
    setFocused(true);
    return () => setFocused(false);
  }, [setFocused]);
}
