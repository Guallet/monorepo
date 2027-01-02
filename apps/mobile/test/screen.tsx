import type { GualletClient } from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ElementType, ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { vi } from 'vitest';

/** Mocked host components are string tags that React Native types do not list. */
export const host = (name: string) => name as unknown as ElementType;

/** Renders a screen that loads its data from a mocked API. */
export function renderScreen(
  screen: ReactElement,
  queryClient: QueryClient,
  api: object,
): ReactTestRenderer {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <GualletClientProvider client={api as GualletClient}>
          {screen}
        </GualletClientProvider>
      </QueryClientProvider>,
    );
  });
  return renderer;
}

/** Lets requests and renders finish until the assertion holds. */
export const until = (assertion: () => void) =>
  vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });
    assertion();
  });
