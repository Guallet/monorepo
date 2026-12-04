import { Fragment } from 'react';
import {
  IconGauge,
  IconPresentationAnalytics,
  IconBuildingBank,
  IconCash,
  IconSparkles,
  IconTools,
  IconCategory2,
  IconChartFunnel,
  IconPigMoney,
  IconRepeat,
  Icon,
} from '@tabler/icons-react';
import { AppShell, Divider, ScrollArea } from '@mantine/core';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { LinksGroup } from './NavbarLinksGroup';

type MenuData = {
  label: string;
  icon: Icon;
  initiallyOpened?: boolean;
  link?: string;
  subLinks?: { label: string; link: string }[];
};

const getMenuData = (t: TFunction): MenuData[] => [
  {
    label: 'Dashboard',
    icon: IconGauge,
    link: '/dashboard',
  },
  {
    label: 'Accounts',
    icon: IconBuildingBank,
    subLinks: [
      { label: 'Overview', link: '/accounts' },
      { label: 'Connections', link: '/connections' },
    ],
  },
  {
    label: 'Transactions',
    icon: IconCash,
    subLinks: [
      { label: 'All transactions', link: '/transactions' },
      { label: 'Inbox', link: '/transactions/inbox' },
    ],
  },
  {
    label: 'Categories',
    icon: IconCategory2,
    subLinks: [
      { label: 'Manage Categories', link: '/categories' },
      { label: 'Rules', link: '/categories/rules' },
    ],
  },
  {
    label: 'Budgets',
    icon: IconChartFunnel,
    link: '/budgets',
  },
  {
    label: 'Saving Goals',
    icon: IconPigMoney,
    link: '/saving-goals',
  },
  {
    label: 'Subscriptions',
    icon: IconRepeat,
    link: '/subscriptions',
  },
  {
    label: 'Reports',
    icon: IconPresentationAnalytics,
    link: '/reports',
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
    label: 'AI Assistant',
    icon: IconSparkles,
    link: '/assistant',
  },
  {
    label: 'Tools',
    icon: IconTools,
    subLinks: [
      { label: 'Loans', link: '/tools/loan' },
      { label: 'Mortgages', link: '/tools/mortgage' },
      { label: 'UK Stamp Duty', link: '/tools/stamp-duty' },
      { label: 'UK Salary Calculator', link: '/tools/salary' },
    ],
  },
];

interface Props {
  onItemSelected: () => void;
}

export function AppNavBar({ onItemSelected }: Readonly<Props>) {
  const { t } = useTranslation();

  return (
    <AppShell.Section grow my="md" component={ScrollArea}>
      {getMenuData(t).map((item) => (
        <Fragment key={item.label}>
          <LinksGroup {...item} onItemSelected={onItemSelected} />
          {item.label === 'Subscriptions' && <Divider my="xs" mx="xs" />}
        </Fragment>
      ))}
    </AppShell.Section>
  );
}
