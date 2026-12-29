const CSV_EXTENSION = '.csv';

/** Types that always mean CSV, whatever the file name is. */
const CSV_MIME_TYPES = new Set([
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'text/x-csv',
]);

/**
 * Types that CSV files often get, but that other files share. Android's file
 * picker only lets the user select files whose reported type is in the list,
 * and the type depends on the app that saved the file.
 */
const SHARED_MIME_TYPES = [
  'application/vnd.ms-excel',
  'text/plain',
  'application/octet-stream',
];

/**
 * What the file picker offers. It is wider than CSV on purpose, so check the
 * selected file with `isCsvFile`.
 */
export const CSV_ACCEPT: Record<string, string[]> = Object.fromEntries(
  [...CSV_MIME_TYPES, ...SHARED_MIME_TYPES].map((type) => [
    type,
    [CSV_EXTENSION],
  ]),
);

export function isCsvFile(file: Pick<File, 'name' | 'type'>): boolean {
  return (
    file.name.toLowerCase().endsWith(CSV_EXTENSION) ||
    CSV_MIME_TYPES.has(file.type)
  );
}
