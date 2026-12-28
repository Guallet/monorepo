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

/** English names. Those of each language are under `components.dateRangePicker.presets.*`. */
export const RANGE_LABELS: Record<RangeValue, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  'last-7-days': 'Last 7 days',
  'last-30-days': 'Last 30 days',
  'last-365-days': 'Last 365 days',
  'last-month': 'Last month',
  'last-12-months': 'Last 12 months',
  'last-year': 'Last year',
  'week-to-date': 'Week to date',
  'month-to-date': 'Month to date',
  'quarter-to-date': 'Quarter to date',
  'year-to-date': 'Year to date',
  custom: 'Custom range',
};

/** The preset's name in the app's language. */
export function getRangeLabel(t: TFunction, value: RangeValue): string {
  return t(`components.dateRangePicker.presets.${value}`, RANGE_LABELS[value]);
}
