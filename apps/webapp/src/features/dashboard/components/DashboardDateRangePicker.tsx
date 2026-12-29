import { Button, ButtonProps, Popover } from '@mantine/core';
import { DatePicker } from '@mantine/dates';
import { IconCalendar } from '@tabler/icons-react';
import dayjs from 'dayjs';
import quarterOfYear from 'dayjs/plugin/quarterOfYear';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/i18n/useLocale';

dayjs.extend(quarterOfYear);

export type DateRange = [string | null, string | null];

interface DashboardDateRangePickerProps extends ButtonProps {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

const FORMAT = 'YYYY-MM-DD';

/** Button that opens a range calendar with common presets. */
export function DashboardDateRangePicker({
  value,
  onChange,
  ...props
}: Readonly<DashboardDateRangePickerProps>) {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [opened, setOpened] = useState(false);
  const today = dayjs();

  const label = (() => {
    const [startValue, endValue] = value;
    if (!startValue || !endValue) {
      return t('screens.dashboard.dateRange.select', 'Select dates');
    }
    const start = dayjs(startValue);
    const end = dayjs(endValue);
    if (
      start.isSame(today.startOf('month'), 'day') &&
      (end.isSame(today, 'day') || end.isSame(today.endOf('month'), 'day'))
    ) {
      return new Intl.DateTimeFormat(locale, {
        month: 'long',
        year: 'numeric',
      }).format(today.toDate());
    }
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).formatRange(start.toDate(), end.toDate());
  })();

  const range = (start: dayjs.Dayjs, end: dayjs.Dayjs): DateRange => [
    start.format(FORMAT),
    end.format(FORMAT),
  ];

  return (
    <Popover
      position="bottom-end"
      trapFocus
      opened={opened}
      onChange={setOpened}
    >
      <Popover.Target>
        <Button
          variant="default"
          leftSection={<IconCalendar size={18} />}
          onClick={() => setOpened((o) => !o)}
          {...props}
        >
          {label}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <DatePicker
          type="range"
          value={value}
          onChange={(next) => {
            onChange(next);
            if (next[0] && next[1]) setOpened(false);
          }}
          presets={[
            {
              value: range(today.subtract(6, 'day'), today),
              label: t('screens.dashboard.dateRange.last7Days', 'Last 7 days'),
            },
            {
              value: range(today.subtract(29, 'day'), today),
              label: t(
                'screens.dashboard.dateRange.last30Days',
                'Last 30 days',
              ),
            },
            {
              value: range(today.startOf('month'), today),
              label: t(
                'screens.dashboard.dateRange.monthToDate',
                'Month to date',
              ),
            },
            {
              value: range(
                today.subtract(1, 'month').startOf('month'),
                today.subtract(1, 'month').endOf('month'),
              ),
              label: t('screens.dashboard.dateRange.lastMonth', 'Last month'),
            },
            {
              value: range(today.startOf('quarter'), today),
              label: t(
                'screens.dashboard.dateRange.quarterToDate',
                'Quarter to date',
              ),
            },
            {
              value: range(
                today.subtract(11, 'month').startOf('month'),
                today.endOf('month'),
              ),
              label: t(
                'screens.dashboard.dateRange.last12Months',
                'Last 12 months',
              ),
            },
            {
              value: range(today.startOf('year'), today),
              label: t(
                'screens.dashboard.dateRange.yearToDate',
                'Year to date',
              ),
            },
            {
              value: range(
                today.subtract(1, 'year').startOf('year'),
                today.subtract(1, 'year').endOf('year'),
              ),
              label: t('screens.dashboard.dateRange.lastYear', 'Last year'),
            },
          ]}
        />
      </Popover.Dropdown>
    </Popover>
  );
}
