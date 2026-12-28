import type { TFunction } from 'i18next';

export type RangeValue =
  | 'today'
  | 'yesterday'
  | 'last-7-days'
  | 'last-30-days'
  | 'last-365-days'
  | 'last-month'
  | 'last-12-months'
  | 'last-year'
  | 'week-to-date'
  | 'month-to-date'
  | 'quarter-to-date'
  | 'year-to-date'
  | 'custom';

/** The preset's name in the app's language. */
export function getRangeLabel(t: TFunction, value: RangeValue): string {
  switch (value) {
    case 'today':
      return t('components.dateRangePicker.presets.today', 'Today');
    case 'yesterday':
      return t('components.dateRangePicker.presets.yesterday', 'Yesterday');
    case 'last-7-days':
      return t('components.dateRangePicker.presets.last-7-days', 'Last 7 days');
    case 'last-30-days':
      return t(
        'components.dateRangePicker.presets.last-30-days',
        'Last 30 days',
      );
    case 'last-365-days':
      return t(
        'components.dateRangePicker.presets.last-365-days',
        'Last 365 days',
      );
    case 'last-month':
      return t('components.dateRangePicker.presets.last-month', 'Last month');
    case 'last-12-months':
      return t(
        'components.dateRangePicker.presets.last-12-months',
        'Last 12 months',
      );
    case 'last-year':
      return t('components.dateRangePicker.presets.last-year', 'Last year');
    case 'week-to-date':
      return t(
        'components.dateRangePicker.presets.week-to-date',
        'Week to date',
      );
    case 'month-to-date':
      return t(
        'components.dateRangePicker.presets.month-to-date',
        'Month to date',
      );
    case 'quarter-to-date':
      return t(
        'components.dateRangePicker.presets.quarter-to-date',
        'Quarter to date',
      );
    case 'year-to-date':
      return t(
        'components.dateRangePicker.presets.year-to-date',
        'Year to date',
      );
    case 'custom':
      return t('components.dateRangePicker.presets.custom', 'Custom range');
  }
}
