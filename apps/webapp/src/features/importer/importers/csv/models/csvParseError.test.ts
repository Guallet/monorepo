import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { parseCsv } from './csvParseError';

const t = ((_key: string, text: string, values = {}) =>
  Object.entries(values).reduce(
    (result, [name, value]) => result.replace(`{{${name}}}`, String(value)),
    text,
  )) as unknown as TFunction;

function firstMessage(csv: string) {
  return parseCsv(t, csv).error;
}

describe('parseCsv', () => {
  it('names the row of the file that has too many columns', () => {
    expect(firstMessage('a,b\n1,2\n1,2,3')).toBe(
      'The CSV file has a row with more columns than the header. Check row 3.',
    );
  });

  it('counts the empty lines before the row', () => {
    expect(firstMessage('a,b\n1,2\n\n\n1,2,3')).toBe(
      'The CSV file has a row with more columns than the header. Check row 5.',
    );
    expect(firstMessage('a,b\n1,2\n\n"x,3')).toBe(
      'The CSV file has a value with missing or misplaced quotes. Check row 4.',
    );
  });

  it('gives no error for a valid file', () => {
    expect(firstMessage('a,b\n1,2\n\n3,4\n')).toBeNull();
  });

  it('names the row of the file that has a missing quote', () => {
    expect(firstMessage('a,b\n1,2\n"x,3')).toBe(
      'The CSV file has a value with missing or misplaced quotes. Check row 3.',
    );
  });
});
