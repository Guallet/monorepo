import dayjs from 'dayjs';

/** The user's current day, as the API and Mantine's date inputs write days. */
export function today(): string {
  return dayjs().format('YYYY-MM-DD');
}

/** Formats a `YYYY-MM-DD` day without moving it to another time zone. */
export function formatDay(day: string, locale: string): string {
  return dayjs(day).toDate().toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
