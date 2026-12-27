import {
  ApiError,
  RulePatternErrorDto,
  RulePatternProblem,
} from '@guallet/api-client';

/**
 * What is wrong with a condition's pattern, by condition id. It holds for that
 * `value` only, so editing the pattern clears it.
 */
export type PatternProblems = Record<
  string,
  { value: string; reason: RulePatternProblem }
>;

type Condition = { id: string; value: string };

/** The problems of a saved rule. */
export function patternProblemsOf(
  conditions: (Condition & { patternProblem: RulePatternProblem | null })[],
): PatternProblems {
  return Object.fromEntries(
    conditions.flatMap(({ id, value, patternProblem }) =>
      patternProblem ? [[id, { value, reason: patternProblem }]] : [],
    ),
  );
}

/** The problems for which the API refused to save these conditions. */
export async function readPatternProblems(
  error: unknown,
  conditions: Condition[],
): Promise<PatternProblems> {
  if (!(error instanceof ApiError) || error.status !== 400) return {};
  const { patternErrors = [] } = await error.readBody<{
    patternErrors: RulePatternErrorDto[];
  }>();
  return Object.fromEntries(
    patternErrors.flatMap(({ conditionIndex, reason }) => {
      const condition = conditions[conditionIndex];
      return condition
        ? [[condition.id, { value: condition.value, reason }]]
        : [];
    }),
  );
}
