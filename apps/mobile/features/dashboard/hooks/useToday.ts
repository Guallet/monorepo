import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const startOfToday = () => new Date(new Date().setHours(0, 0, 0, 0));

/**
 * The start of the current day. It changes when a new day starts, but only
 * while the screen is focused, and keeps the same value during the day.
 */
export function useToday(): Date {
  const isFocused = useIsFocused();
  const [today, setToday] = useState(startOfToday);

  useEffect(() => {
    if (!isFocused) return;

    let timeout: ReturnType<typeof setTimeout>;
    const refresh = () => {
      const next = startOfToday();
      setToday((current) =>
        current.getTime() === next.getTime() ? current : next,
      );
      const tomorrow = new Date(next);
      tomorrow.setDate(tomorrow.getDate() + 1);
      clearTimeout(timeout);
      timeout = setTimeout(
        refresh,
        Math.max(tomorrow.getTime() - Date.now(), 1000),
      );
    };

    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      subscription.remove();
      clearTimeout(timeout);
    };
  }, [isFocused]);

  return today;
}
