export const PERIOD_OPTIONS = [
  { id: 'last7Days', label: 'Last 7 days' },
  { id: 'last30Days', label: 'Last 30 days' },
  { id: 'monthToDate', label: 'Month to date' },
  { id: 'lastMonth', label: 'Last month' },
  { id: 'quarterToDate', label: 'Quarter to date' },
  { id: 'last12Months', label: 'Last 12 months' },
  { id: 'yearToDate', label: 'Year to date' },
  { id: 'lastYear', label: 'Last year' },
] as const;

export type PeriodId = (typeof PERIOD_OPTIONS)[number]['id'];

/** Both days are included. */
export type Period = { label: string; startDate: Date; endDate: Date };

export function getPeriod(id: PeriodId, today: Date): Period {
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  const label = PERIOD_OPTIONS.find((option) => option.id === id)!.label;
  const upToToday = (startDate: Date) => ({ label, startDate, endDate: today });

  switch (id) {
    case 'last7Days':
      return upToToday(new Date(year, month, day - 6));
    case 'last30Days':
      return upToToday(new Date(year, month, day - 29));
    case 'monthToDate':
      return upToToday(new Date(year, month, 1));
    case 'lastMonth':
      return {
        label,
        startDate: new Date(year, month - 1, 1),
        endDate: new Date(year, month, 0),
      };
    case 'quarterToDate':
      return upToToday(new Date(year, month - (month % 3), 1));
    case 'last12Months':
      return upToToday(new Date(year, month - 11, 1));
    case 'yearToDate':
      return upToToday(new Date(year, 0, 1));
    case 'lastYear':
      return {
        label,
        startDate: new Date(year - 1, 0, 1),
        endDate: new Date(year - 1, 11, 31),
      };
  }
}
