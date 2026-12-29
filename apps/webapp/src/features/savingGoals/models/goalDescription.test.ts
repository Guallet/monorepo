import { describe, expect, it } from 'vitest';
import { descriptionUpdate } from './goalDescription';

describe('descriptionUpdate', () => {
  it.each(['', 'Two weeks away', ' Two weeks away '])(
    'leaves out the description %j when it was not changed',
    (stored) => {
      expect(descriptionUpdate(stored, stored)).toEqual({});
    },
  );

  it.each(['', '   '])('sends an empty string when cleared to %j', (value) => {
    expect(descriptionUpdate(value, 'Two weeks away')).toEqual({
      description: '',
    });
  });

  it('sends a new description without the spaces around it', () => {
    expect(descriptionUpdate(' Three weeks ', '')).toEqual({
      description: 'Three weeks',
    });
    expect(descriptionUpdate('Three weeks', 'Two weeks')).toEqual({
      description: 'Three weeks',
    });
  });

  it('leaves out spaces typed around the same text', () => {
    expect(descriptionUpdate('  ', '')).toEqual({});
    expect(descriptionUpdate('Two weeks ', 'Two weeks')).toEqual({});
  });
});
