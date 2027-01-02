import { describe, expect, it } from 'vitest';
import { ApiError } from '../GualletClient';
import { getAccountConflict } from './accountConflict';

const refused = (status: number, body: object) =>
  new ApiError('', status, new Response(JSON.stringify(body), { status }));

describe('getAccountConflict', () => {
  it.each([
    [refused(409, { code: 'account_in_shared_goal' }), 'savingGoal'],
    [refused(409, { message: 'Unlink the mortgage' }), 'property'],
    [refused(400, { code: 'account_in_shared_goal' }), null],
    [new Error('Network'), null],
  ])('reads %s', async (error, expected) => {
    await expect(getAccountConflict(error)).resolves.toBe(expected);
  });
});
