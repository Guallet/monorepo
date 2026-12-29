import '@fontsource-variable/inter';

// Import styles of packages that you've installed.
// All packages except `@mantine/hooks` require styles imports
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/charts/styles.css';
import '@mantine/dropzone/styles.css';

import { GualletThemeProvider } from '@guallet/ui-react';
import { Notifications } from '@mantine/notifications';
import { RouterProvider } from '@tanstack/react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { GualletClientProvider } from '@guallet/api-react';
import { router, TanStackRouterDevtools } from './router.tsx';
import { gualletClient } from '@/api/gualletClient.ts';
import { MantineThemeProvider } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';

import { WebAuthProvider } from './auth/WebAuthProvider.tsx';

// Init i18n
import './i18n/i18n';
import { useTranslation } from 'react-i18next';

// Create a Query client
const queryClient = new QueryClient();

export default function App() {
  // Without Suspense: there is no boundary above the app.
  const { t, i18n, ready } = useTranslation(undefined, { useSuspense: false });

  // Mantine's own label is only in English.
  const translatedTheme = ready
    ? {
        components: {
          PasswordInput: {
            defaultProps: {
              visibilityToggleButtonProps: {
                'aria-label': t(
                  'components.passwordInput.toggle',
                  'Show or hide password',
                ),
              },
            },
          },
        },
      }
    : undefined;

  return (
    <GualletThemeProvider>
      <MantineThemeProvider theme={translatedTheme}>
        <DatesProvider
          settings={{
            locale: i18n.resolvedLanguage ?? i18n.language,
          }}
        >
          <Notifications />
          <QueryClientProvider client={queryClient}>
            <WebAuthProvider>
              <GualletClientProvider client={gualletClient}>
                <RouterProvider router={router} />
                {/* Tanstack Dev Tools */}
                <TanStackRouterDevtools router={router} />
                <ReactQueryDevtools initialIsOpen={false} />
                {/* END Tanstack Dev Tools */}
              </GualletClientProvider>
            </WebAuthProvider>
          </QueryClientProvider>
        </DatesProvider>
      </MantineThemeProvider>
    </GualletThemeProvider>
  );
}
