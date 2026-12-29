import type { TFunction } from 'i18next';
import Papa, { type ParseError, type ParseResult } from 'papaparse';

/**
 * Parses a CSV file with headers. On failure, explains the first error: Papa
 * Parse only has English.
 */
export function parseCsv(
  t: TFunction,
  csv: string,
): { result: ParseResult<unknown>; error: string | null } {
  const result = Papa.parse(csv, { header: true, skipEmptyLines: true });
  const [error] = result.errors;
  return {
    result,
    error: error ? getErrorMessage(t, error, csv, result.meta.delimiter) : null,
  };
}

function getErrorMessage(
  t: TFunction,
  error: ParseError,
  csv: string,
  delimiter: string,
): string {
  const reason = getReason(t, error.code);
  if (error.row === undefined) return reason;
  return t(
    'screens.importer.csv.upload.errors.parse.atRow',
    '{{reason}} Check row {{row}}.',
    {
      reason,
      row:
        error.type === 'FieldMismatch'
          ? getFileRow(csv, delimiter, error.row)
          : error.row + 1,
    },
  );
}

/**
 * Papa Parse counts the rows with too few or too many fields from zero, without
 * the header and the empty lines. Finds the row as a spreadsheet numbers it.
 */
function getFileRow(csv: string, delimiter: string, dataRow: number): number {
  const rows = Papa.parse<string[]>(csv, { delimiter }).data;
  const filledRows = rows.flatMap((cells, index) =>
    cells.length === 1 && cells[0] === '' ? [] : [index + 1],
  );
  return filledRows[dataRow + 1] ?? dataRow + 2;
}

function getReason(t: TFunction, code: ParseError['code']): string {
  switch (code) {
    case 'MissingQuotes':
    case 'InvalidQuotes':
      return t(
        'screens.importer.csv.upload.errors.parse.quotes',
        'The CSV file has a value with missing or misplaced quotes.',
      );
    case 'UndetectableDelimiter':
      return t(
        'screens.importer.csv.upload.errors.parse.delimiter',
        'Could not detect how the columns in the CSV file are separated.',
      );
    case 'TooFewFields':
      return t(
        'screens.importer.csv.upload.errors.parse.tooFewFields',
        'The CSV file has a row with fewer columns than the header.',
      );
    case 'TooManyFields':
      return t(
        'screens.importer.csv.upload.errors.parse.tooManyFields',
        'The CSV file has a row with more columns than the header.',
      );
    default:
      return t(
        'screens.importer.csv.upload.errors.unreadable',
        "Failed to read the CSV file. Please ensure it's a valid CSV format.",
      );
  }
}
