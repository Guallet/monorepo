import {
  IconLayoutDashboard,
  IconPresentationAnalytics,
  IconBuildingBank,
  IconListDetails,
  IconInbox,
  IconSparkles,
  IconTools,
  IconCategory2,
  IconChartFunnel,
  IconPigMoney,
  IconRepeat,
  Icon,
} from '@tabler/icons-react';
import { AppShell, Box, Group, ScrollArea, Stack, Text } from '@mantine/core';
import { useRouterState } from '@tanstack/react-router';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useTransactionInbox } from '@guallet/api-react';
import { useTheme } from '@guallet/ui-react';
import { NotificationIcon } from '@/features/notifications/components/NotificationIcon';
import { AppBrand } from '../AppBrand';
import { UserMenuButton } from '../UserMenuButton';
import { LinksGroup } from './NavbarLinksGroup';

export type MenuItem = {
  key: string;
  label: string;
  icon: Icon;
  link?: string;
  badge?: number;
  subLinks?: { label: string; link: string }[];
};

type MenuGroup = { key: string; label: string; items: MenuItem[] };

const getMenuGroups = (t: TFunction, inboxCount: number): MenuGroup[] => [
  {
    key: 'overview',
    label: t('layout.nav.groups.overview', 'Overview'),
    items: [
      {
        key: 'dashboard',
        label: t('layout.nav.dashboard', 'Dashboard'),
        icon: IconLayoutDashboard,
        link: '/dashboard',
      },
      {
        key: 'accounts',
        label: t('layout.nav.accounts', 'Accounts'),
        icon: IconBuildingBank,
        link: '/accounts',
      },
      {
        key: 'transactions',
        label: t('layout.nav.transactions', 'Transactions'),
        icon: IconListDetails,
        link: '/transactions',
      },
      {
        key: 'inbox',
        label: t('layout.nav.inbox', 'Inbox'),
        icon: IconInbox,
        link: '/transactions/inbox',
        badge: inboxCount,
      },
    ],
  },
  {
    key: 'plan',
    label: t('layout.nav.groups.plan', 'Plan'),
    items: [
      {
        key: 'budgets',
        label: t('layout.nav.budgets', 'Budgets'),
        icon: IconChartFunnel,
        link: '/budgets',
      },
      {
        key: 'savingGoals',
        label: t('layout.nav.savingGoals', 'Saving goals'),
        icon: IconPigMoney,
        link: '/saving-goals',
      },
      {
        key: 'subscriptions',
        label: t('layout.nav.subscriptions', 'Subscriptions'),
        icon: IconRepeat,
        link: '/subscriptions',
      },
      {
        key: 'categories',
        label: t('layout.nav.categories', 'Categories'),
        icon: IconCategory2,
        subLinks: [
          {
            label: t('layout.nav.manageCategories', 'Manage categories'),
            link: '/categories',
          },
          { label: t('layout.nav.rules', 'Rules'), link: '/categories/rules' },
        ],
      },
    ],
  },
  {
    key: 'insights',
    label: t('layout.nav.groups.insights', 'Insights'),
    items: [
      {
        key: 'reports',
        label: t('layout.nav.reports', 'Reports'),
        icon: IconPresentationAnalytics,
        subLinks: [
          {
            label: t('screens.reports.cashflow.title', 'Cashflow'),
            link: '/reports/cashflow',
          },
          {
            label: t('screens.reports.moneyFlow.title', 'Money flow'),
            link: '/reports/money-flow',
          },
        ],
      },
      {
        key: 'assistant',
        label: t('layout.nav.assistant', 'AI assistant'),
        icon: IconSparkles,
        link: '/assistant',
      },
      {
        key: 'tools',
        label: t('layout.nav.toolsGroup', 'Tools'),
        icon: IconTools,
        subLinks: [
          { label: t('layout.nav.tools.loans', 'Loans'), link: '/tools/loan' },
          {
            label: t('layout.nav.tools.mortgages', 'Mortgages'),
            link: '/tools/mortgage',
          },
          {
            label: t('layout.nav.tools.stampDuty', 'UK stamp duty'),
            link: '/tools/stamp-duty',
          },
          {
            label: t('layout.nav.tools.salary', 'UK salary calculator'),
            link: '/tools/salary',
          },
        ],
      },
    ],
  },
];

function matchesPath(itemPath: string, currentPath: string): boolean {
  return currentPath === itemPath || currentPath.startsWith(`${itemPath}/`);
}

/**
 * The most specific menu link that matches the current path, so that
 * `/transactions/inbox` highlights Inbox and not Transactions.
 */
function findActiveLink(
  groups: MenuGroup[],
  currentPath: string,
): string | null {
  const links = groups.flatMap((group) =>
    group.items.flatMap((item) => [
      ...(item.link ? [item.link] : []),
      ...(item.subLinks ?? []).map((sub) => sub.link),
    ]),
  );
  return (
    links
      .filter((link) => matchesPath(link, currentPath))
      .sort((a, b) => b.length - a.length)[0] ?? null
  );
}

interface Props {
  onItemSelected: () => void;
}

export function AppNavBar({ onItemSelected }: Readonly<Props>) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { location } = useRouterState();
  const { metadata } = useTransactionInbox({ pageSize: 1 });

  const groups = getMenuGroups(t, metadata?.total ?? 0);
  const activeLink = findActiveLink(groups, location.pathname);

  return (
    <>
      <AppShell.Section visibleFrom="md" px="lg" pt="lg" pb="sm">
        <AppBrand />
      </AppShell.Section>

      <AppShell.Section grow component={ScrollArea} px="sm" py="sm">
        <nav aria-label={t('layout.nav.label', 'Main')}>
          <Stack gap="lg">
            {groups.map((group) => (
              <Stack key={group.key} gap={2}>
                <Text className="gu-eyebrow" px="sm" pb={6}>
                  {group.label}
                </Text>
                {group.items.map(({ key, ...item }) => (
                  <LinksGroup
                    key={key}
                    {...item}
                    activeLink={activeLink}
                    onItemSelected={onItemSelected}
                  />
                ))}
              </Stack>
            ))}
          </Stack>
        </nav>
      </AppShell.Section>

      <AppShell.Section
        visibleFrom="md"
        p="sm"
        style={{ borderTop: `1px solid ${colors.surface.border.primary}` }}
      >
        <Group gap="xs" wrap="nowrap">
          <Box style={{ flex: 1, minWidth: 0 }}>
            <UserMenuButton variant="sidebar" />
          </Box>
          <NotificationIcon />
        </Group>
      </AppShell.Section>
    </>
  );
}
