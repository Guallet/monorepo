import type { RulePatternProblem } from '@guallet/api-client';
import type { TFunction } from 'i18next';

/** Tells the user how to fix a pattern. */
export function patternProblemMessage(
  t: TFunction,
  reason: RulePatternProblem,
): string {
  switch (reason) {
    case 'invalid_syntax':
      return t(
        'screens.rules.form.conditions.value.patternProblem.invalidSyntax',
        'This is not a valid regular expression.',
      );
    case 'too_long':
      return t(
        'screens.rules.form.conditions.value.patternProblem.tooLong',
        'Use 2000 characters or fewer.',
      );
    case 'lookahead':
      return t(
        'screens.rules.form.conditions.value.patternProblem.lookahead',
        'Remove the lookahead: (?=…) and (?!…) are not supported.',
      );
    case 'backreference':
      return t(
        'screens.rules.form.conditions.value.patternProblem.backreference',
        'Remove the backreference, such as \\1: it is not supported.',
      );
    case 'repeat_limit':
      return t(
        'screens.rules.form.conditions.value.patternProblem.repeatLimit',
        'Repeat 1000 times or fewer. Nested repeats are multiplied.',
      );
    default:
      return t(
        'screens.rules.form.conditions.value.patternProblem.unsupported',
        'This pattern uses syntax that is not supported.',
      );
  }
}
