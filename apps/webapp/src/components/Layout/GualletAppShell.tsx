import { AppShell } from '@mantine/core';
import { AppNavBar } from './AppNavBar/AppNavBar';
import { useDisclosure } from '@mantine/hooks';
import AppHeader from './AppHeader';
import { Outlet } from '@tanstack/react-router';
import { useTheme } from '@guallet/ui-react';
import { useSaveInitialLanguage } from '@guallet/api-react';
import { useLocale } from '@/i18n/useLocale';
import { ImportJobMonitor } from '@/features/importer/components/ImportJobMonitor';
import { useState } from 'react';
import { FocusedLayoutContext } from './FocusedLayoutContext';

/**
 * Clarity app shell: a fixed sidebar from the `md` breakpoint up, and a
 * compact top bar with a full-screen navigation menu below it. Screens that
 * call `useFocusedLayout`, such as forms, hide both and fill the window.
 */
export default function GualletAppShell() {
  const [opened, { close, toggle }] = useDisclosure();
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const { language } = useLocale();
  useSaveInitialLanguage([language]);

  return (
    <FocusedLayoutContext value={setFocused}>
      <ImportJobMonitor />
      <AppShell
        disabled={focused}
        header={{ height: { base: 56, md: 0 } }}
        navbar={{
          width: 256,
          breakpoint: 'md',
          collapsed: { mobile: !opened },
        }}
        bg={colors.surface.background.page}
        padding={focused ? 0 : { base: 'md', md: 'xl' }}
      >
        <AppShell.Header hiddenFrom="md">
          <AppHeader isOpened={opened} onToggle={toggle} />
        </AppShell.Header>

        <AppShell.Navbar>
          <AppNavBar onItemSelected={close} />
        </AppShell.Navbar>

        <AppShell.Main>
          <Outlet />
        </AppShell.Main>
      </AppShell>
    </FocusedLayoutContext>
  );
}
