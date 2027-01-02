import { useMobileUserPreferences } from '@/features/settings/useMobileUserPreferences';
import { formatPreferenceDate } from '@/utils/formatPreferenceDate';

/** Says when a connection was synced, in the user's own time and date format. */
export function useSyncLabel() {
  const { dateFormat } = useMobileUserPreferences();
  return (lastSyncedAt: string | null): string => {
    if (!lastSyncedAt) return 'Not synced yet';
    const date = new Date(lastSyncedAt);
    const time = date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `Synced ${formatPreferenceDate(date, dateFormat)}, ${time}`;
  };
}
