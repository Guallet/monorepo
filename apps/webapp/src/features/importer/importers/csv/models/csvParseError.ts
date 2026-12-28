import type { TFunction } from 'i18next';
import type { ParseError } from 'papaparse';

/** Explains why a CSV file could not be parsed. Papa Parse only has English. */
export function csvParseErrorMessage(
  t: TFunction,
  { type, code, row }: ParseError,
): string {
  const reason = getReason(t, code);
  if (row === undefined) return reason;
  return t(
    'screens.importer.csv.upload.errors.parse.atRow',
    '{{reason}} Check row {{row}}.',
    // Papa Parse counts from zero, and leaves the header out of the rows with
    // too few or too many fields.
    { reason, row: type === 'FieldMismatch' ? row + 2 : row + 1 },
  );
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
