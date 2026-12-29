import { describe, expect, it } from 'vitest';
import { CSV_ACCEPT, isCsvFile } from './csvFile';

describe('CSV file selection', () => {
  it.each([
    'text/csv',
    'text/comma-separated-values',
    'application/vnd.ms-excel',
    'text/plain',
    'application/octet-stream',
  ])('offers and accepts a .csv file reported as %s', (type) => {
    expect(CSV_ACCEPT).toHaveProperty([type]);
    expect(isCsvFile({ name: 'export.csv', type })).toBe(true);
  });

  it('accepts a .csv file without a type, in any case', () => {
    expect(isCsvFile({ name: 'EXPORT.CSV', type: '' })).toBe(true);
  });

  it.each([
    'text/csv',
    'text/comma-separated-values',
    'application/csv',
    'text/x-csv',
  ])('offers and accepts %s when the name has no extension', (type) => {
    expect(CSV_ACCEPT).toHaveProperty([type]);
    expect(isCsvFile({ name: 'export', type })).toBe(true);
  });

  it.each([
    ['notes.txt', 'text/plain'],
    ['book.xls', 'application/vnd.ms-excel'],
    ['data.bin', 'application/octet-stream'],
  ])('rejects %s', (name, type) => {
    expect(isCsvFile({ name, type })).toBe(false);
  });
});
