import { describe, expect, it } from 'vitest';
import { availableGoalAccountIds } from './goalAccounts';

describe('availableGoalAccountIds', () => {
  it('leaves out accounts that no longer exist', () => {
    expect(
      availableGoalAccountIds(
        ['deleted', 'current'],
        [{ id: 'current' }, { id: 'other' }],
      ),
    ).toEqual(['current']);
    expect(availableGoalAccountIds(['deleted'], [])).toEqual([]);
  });
});
