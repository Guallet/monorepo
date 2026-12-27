import { describe, expect, it } from 'vitest';
import { editedGoalFields } from './goalUpdate';

const loaded = {
  description: 'Beach',
  targetDate: new Date(2031, 4, 20) as Date | null,
};

describe('editedGoalFields', () => {
  it.each([
    loaded,
    { ...loaded, description: ' Beach ' },
    { ...loaded, targetDate: new Date(2031, 4, 20, 23, 30) },
  ])('leaves out the same text and day: %o', (value) => {
    expect(editedGoalFields(value, loaded)).toEqual({});
  });

  it('leaves out a goal without a description or date', () => {
    const empty = { description: '', targetDate: null };
    expect(editedGoalFields(empty, empty)).toEqual({});
  });

  it('sends an empty description and a null date when they are cleared', () => {
    expect(
      editedGoalFields({ description: '  ', targetDate: null }, loaded),
    ).toEqual({ description: '', targetDate: null });
  });

  it('sends the new text and the end of the new day', () => {
    expect(
      editedGoalFields(
        { description: ' City ', targetDate: new Date(2031, 5, 1, 0, 30) },
        loaded,
      ),
    ).toEqual({
      description: 'City',
      targetDate: new Date('2031-06-01T23:59:59.999Z'),
    });
  });
});
