import { AppScreen } from '@/components/layout/AppScreen';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { AiState } from './AiState';

interface AiItemScreenProps<T> {
  title: string;
  /** Undefined while it loads, and if it doesn't exist. */
  item: T | undefined;
  query: { data: unknown; isLoading: boolean; refetch: () => unknown };
  children: (item: T) => ReactNode;
}

/** A screen for one provider or agent, once it has loaded. */
export function AiItemScreen<T>({
  title,
  item,
  query,
  children,
}: Readonly<AiItemScreenProps<T>>) {
  const router = useRouter();
  // It stays while the deleted item leaves the list.
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);

  if (shown)
    return <AppScreen headerTitle={title}>{children(shown)}</AppScreen>;
  if (query.isLoading) {
    return (
      <AppScreen headerTitle={title}>
        <AiState title="Loading…" isLoading />
      </AppScreen>
    );
  }
  if (!query.data) {
    return (
      <AppScreen headerTitle={title}>
        <AiState
          title="Couldn’t load the settings"
          body="Check your connection and try again."
          action="Try again"
          onAction={() => void query.refetch()}
        />
      </AppScreen>
    );
  }
  return (
    <AppScreen headerTitle={title}>
      <AiState
        title="It doesn’t exist anymore"
        action="See the AI settings"
        onAction={() => router.dismissTo('/ai-settings')}
      />
    </AppScreen>
  );
}
