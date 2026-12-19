import { Button, Grid } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useRouter } from '@tanstack/react-router';
import { useUser } from '@guallet/api-react';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BaseScreen } from '@/components/Screens/BaseScreen';
import { DashboardKpis } from '../components/DashboardKpis';
import {
  DashboardDateRangePicker,
  DateRange,
} from '../components/DashboardDateRangePicker';
import { BalanceTrendWidget } from '../components/widgets/BalanceTrendWidget';
import { BudgetsWidget } from '../components/widgets/BudgetsWidget';
import { CurrentAccountsWidget } from '../components/widgets/CurrentAccountsWidget';
import { ExpenditureByCategoryWidget } from '../components/widgets/ExpenditureByCategoryWidget';
import { LastTransactionsWidget } from '../components/widgets/LastTransactionsWidget';
import { MonthlyInAndOutWidget } from '../components/widgets/MonthlyInAndOutWidget';
import { NotificationsWidget } from '../components/widgets/NotificationsWidget';
import { RecurringPaymentsWidget } from '../components/widgets/RecurringPaymentsWidget';
import { SavingGoalsWidget } from '../components/widgets/SavingGoalsWidget';
import { TransactionsInboxWidget } from '../components/widgets/TransactionsInboxWidget';

export function DashboardScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { user } = useUser();
  const [dateRange, setDateRange] = useState<DateRange>([
    dayjs().startOf('month').format('YYYY-MM-DD'),
    dayjs().format('YYYY-MM-DD'),
  ]);
  // While a range is being picked only one end is set. The widgets keep the
  // last complete range rather than loading everything from one side.
  const [appliedRange, setAppliedRange] = useState(dateRange);
  const isPartial = (dateRange[0] === null) !== (dateRange[1] === null);
  if (
    !isPartial &&
    (appliedRange[0] !== dateRange[0] || appliedRange[1] !== dateRange[1])
  ) {
    setAppliedRange(dateRange);
  }
  const [startDate, endDate] = appliedRange;

  const hour = new Date().getHours();
  const firstName = user?.name?.trim().split(/\s+/)[0];
  const greeting =
    hour < 12
      ? t('screens.dashboard.greeting.morning', 'Good morning')
      : hour < 18
        ? t('screens.dashboard.greeting.afternoon', 'Good afternoon')
        : t('screens.dashboard.greeting.evening', 'Good evening');

  const todayLabel = new Intl.DateTimeFormat(i18n.language, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return (
    <BaseScreen
      eyebrow={todayLabel}
      title={firstName ? `${greeting}, ${firstName}` : greeting}
      actions={
        <>
          <DashboardDateRangePicker value={dateRange} onChange={setDateRange} />
          <Button
            leftSection={<IconPlus size={18} />}
            onClick={() => router.navigate({ to: '/transactions/create' })}
          >
            {t('screens.dashboard.addTransaction', 'Add transaction')}
          </Button>
        </>
      }
    >
      <Grid gap="lg">
        <Grid.Col span={12}>
          <DashboardKpis startDate={startDate} endDate={endDate} />
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 8 }}>
          <BalanceTrendWidget startDate={startDate} endDate={endDate} />
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <BudgetsWidget />
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 8 }}>
          <LastTransactionsWidget />
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 4 }}>
          <RecurringPaymentsWidget />
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 6 }}>
          <MonthlyInAndOutWidget startDate={startDate} endDate={endDate} />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <ExpenditureByCategoryWidget
            startDate={startDate}
            endDate={endDate}
          />
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 6, xl: 3 }}>
          <TransactionsInboxWidget />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6, xl: 3 }}>
          <SavingGoalsWidget />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6, xl: 3 }}>
          <CurrentAccountsWidget />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6, xl: 3 }}>
          <NotificationsWidget />
        </Grid.Col>
      </Grid>
    </BaseScreen>
  );
}
