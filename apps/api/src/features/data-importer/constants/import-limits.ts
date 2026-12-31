/**
 * Limits of one import, next to the 10 MB limit of every request. Keep
 * `apps/docs/docs/guide/import-and-export.md` in step.
 */
export const IMPORT_LIMITS = {
  /** Transactions of any format. */
  rows: 100_000,
  /** Columns of a CSV row. */
  columns: 200,
  /** Characters of any value: a cell, a column name, a mapping or a field. */
  textLength: 10_000,
  /** Account mappings, and category mappings. */
  mappings: 1_000,
} as const;
