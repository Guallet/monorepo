// @vitest-environment jsdom
import type { GualletClient } from '@guallet/api-client';
import {
  GualletClientProvider,
  useSaveInitialLanguage,
  useUserSettingsMutations,
} from '@guallet/api-react';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

const settings = {
  currencies: { default_currency: null, preferred_currencies: [] },
  language: null,
};

/** The settings were loaded before the connection dropped. */
function offline(updateUserSettings: () => Promise<unknown>) {
  onlineManager.setOnline(false);
  const client = {
    user: { getUserSettings: async () => settings, updateUserSettings },
  } as unknown as GualletClient;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
  queryClient.setQueryData(['user', 'settings'], settings);
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <GualletClientProvider client={client}>{children}</GualletClientProvider>
    </QueryClientProvider>
  );
}

afterEach(() => onlineManager.setOnline(true));

it('saves the first language once the connection is back', async () => {
  const update = vi.fn().mockResolvedValue({ ...settings, language: 'es' });
  renderHook(() => useSaveInitialLanguage(['es-ES']), {
    wrapper: offline(update),
  });
  // Lets a request that doesn't wait for the connection start.
  await act(async () => {});
  expect(update).not.toHaveBeenCalled();

  act(() => onlineManager.setOnline(true));
  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith({ initial_language: 'es' }),
  );
});

it('reports a change that the user makes offline at once', async () => {
  const { result } = renderHook(() => useUserSettingsMutations(), {
    wrapper: offline(() => Promise.reject(new Error('Offline'))),
  });

  await expect(
    result.current.updateUserSettingsMutation.mutateAsync({ language: 'en' }),
  ).rejects.toThrow('Offline');
});
