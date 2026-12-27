import { describe, expect, it } from 'vitest';
import { targetDateUpdate } from './goalDate';

const stored = new Date(2031, 4, 20, 15, 30);

describe('targetDateUpdate', () => {
  it('keeps a goal without a date undated when something else changes', () => {
    expect(targetDateUpdate(null, null)).toEqual({});
  });

  it('leaves out a date that was not changed', () => {
    expect(targetDateUpdate(stored, stored)).toEqual({});
    expect(targetDateUpdate('2031-05-20', stored)).toEqual({});
  });

  it('sends null when the date is cleared', () => {
    expect(targetDateUpdate(null, stored)).toEqual({ targetDate: null });
  });

  it.each([null, stored])('sends a new date when it was %s', (initial) => {
    expect(targetDateUpdate('2031-06-01', initial)).toEqual({
      targetDate: new Date(2031, 5, 1),
    });
  });
});
