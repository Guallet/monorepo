import { ApiError } from '@guallet/api-client';
import { describe, expect, it } from 'vitest';
import { patternProblemsOf, readPatternProblems } from './patternProblems';

const conditions = [
  { id: 'a', value: 'uber' },
  { id: 'b', value: 'A{1001}' },
];
const apiError = (status: number, body: object) =>
  new ApiError('', status, new Response(JSON.stringify(body), { status }));

describe('readPatternProblems', () => {
  it('finds the condition the API refused', async () => {
    const error = apiError(400, {
      patternErrors: [
        { conditionIndex: 1, reason: 'repeat_limit' },
        { conditionIndex: 7, reason: 'lookahead' },
      ],
    });

    expect(await readPatternProblems(error, conditions)).toEqual({
      b: { value: 'A{1001}', reason: 'repeat_limit' },
    });
  });

  it.each([
    apiError(400, { message: 'Category not found' }),
    apiError(500, {}),
    new TypeError('Failed to fetch'),
  ])('finds none in another error', async (error) => {
    expect(await readPatternProblems(error, conditions)).toEqual({});
  });
});

describe('patternProblemsOf', () => {
  it('keeps the conditions that have a problem', () => {
    expect(
      patternProblemsOf([
        { id: 'a', value: 'uber', patternProblem: null },
        { id: 'b', value: '(?=x)', patternProblem: 'lookahead' },
      ]),
    ).toEqual({ b: { value: '(?=x)', reason: 'lookahead' } });
  });
});
