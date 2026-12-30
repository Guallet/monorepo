import type { GualletClient } from '@guallet/api-client';
import { GualletClientProvider } from '@guallet/api-react';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen as page } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { createInstance } from 'i18next';
import type { ReactNode } from 'react';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import translation from '../../public/locales/en/translation.json';

/**
 * Renders a screen with the real query hooks over a fake API client. The file
 * that uses it must start with `// @vitest-environment jsdom`.
 */
export async function renderScreen(
  screen: ReactNode,
  client: Record<string, Record<string, unknown>>,
) {
  const i18n = createInstance();
  await i18n.use(initReactI18next).init({
    lng: 'en',
    resources: { en: { translation } },
    interpolation: { escapeValue: false },
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <GualletClientProvider client={client as unknown as GualletClient}>
        {/* Skips the transitions, which never end in jsdom. */}
        <MantineProvider env="test">
          <I18nextProvider i18n={i18n}>{screen}</I18nextProvider>
        </MantineProvider>
      </GualletClientProvider>
    </QueryClientProvider>,
  );
  return { queryClient, user: userEvent.setup() };
}

/** Forms have a save button for each screen width; CSS shows one of them. */
export function clickSubmit(user: UserEvent, name: string) {
  return user.click(page.getAllByRole('button', { name })[0]);
}
