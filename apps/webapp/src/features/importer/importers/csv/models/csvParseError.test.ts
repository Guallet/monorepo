import type { TFunction } from 'i18next';
import Papa from 'papaparse';
import { describe, expect, it } from 'vitest';
import { csvParseErrorMessage } from './csvParseError';

const t = ((_key: string, text: string, values = {}) =>
  Object.entries(values).reduce(
    (result, [name, value]) => result.replace(`{{${name}}}`, String(value)),
    text,
  )) as unknown as TFunction;

function firstMessage(csv: string) {
  const { errors } = Papa.parse(csv, { header: true });
  return csvParseErrorMessage(t, errors[0]);
}

describe('csvParseErrorMessage', () => {
  it('names the row of the file that has too many columns', () => {
    expect(firstMessage('a,b\n1,2\n1,2,3')).toBe(
      'The CSV file has a row with more columns than the header. Check row 3.',
    );
  });

  it('names the row of the file that has a missing quote', () => {
    expect(firstMessage('a,b\n1,2\n"x,3')).toBe(
      'The CSV file has a value with missing or misplaced quotes. Check row 3.',
    );
  });
});
