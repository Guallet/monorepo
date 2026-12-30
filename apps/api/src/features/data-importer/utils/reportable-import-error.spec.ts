import { inspect } from 'node:util';
import { toReportableImportError } from './reportable-import-error';

const report = (error: unknown) => toReportableImportError(error, 'csv');

describe('toReportableImportError', () => {
  it('keeps the type, the code and the frames but not the message', () => {
    const error = Object.assign(new TypeError('Cannot create\nGroceries'), {
      code: '22P02',
      detail: 'Groceries',
      cause: new Error('Groceries'),
    });

    const reported = report(error);

    expect(reported.message).toBe('CSV import failed: TypeError: 22P02');
    expect(reported.stack).toContain('reportable-import-error.spec.ts');
    expect(inspect(reported, { showHidden: true })).not.toContain('Groceries');
  });

  it('leaves out a stack that does not start with the message', () => {
    const error = new Error('Groceries');
    error.message = 'changed';

    expect(inspect(report(error))).not.toContain('Groceries');
  });

  it('leaves out a code that is free text', () => {
    const error = Object.assign(new Error('failed'), {
      code: 'Cannot create Groceries',
    });

    expect(report(error).message).toBe('CSV import failed: Error');
  });

  it('hides a thrown value that is not an error', () => {
    expect(report('Groceries').message).toBe('CSV import failed');
  });
});
