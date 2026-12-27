import { RE2JS, RE2JSSyntaxException } from 're2js';
import {
  PatternError,
  type PatternProblem,
  toRe2Syntax,
  toRe2Text,
} from './to-re2-syntax';

/** A compiled "matches regex" pattern. */
export type RulePattern = { test: (text: string) => boolean };

/** Long enough for a list of merchants; bounds the work one pattern can do. */
export const MAX_PATTERN_LENGTH = 2000;

/** RE2's limit, which also covers nested repeats multiplied together. */
export const MAX_PATTERN_REPEATS = 1000;

/**
 * Compiles a user's pattern, or throws a `PatternError` that says why it can't
 * be used.
 *
 * Users write these patterns, so never give one to JavaScript's `RegExp`: a
 * pattern like `(a+)+$` can block the process there. RE2 matches in time linear
 * in the text.
 */
function compile(value: string): RulePattern {
  if (value.length > MAX_PATTERN_LENGTH) throw new PatternError('too_long');
  const translated = toRe2Syntax(value);
  try {
    const pattern = RE2JS.compile(translated, RE2JS.LOOKBEHINDS);
    return { test: (text) => pattern.test(toRe2Text(text)) };
  } catch (error) {
    throw new PatternError(
      error instanceof RE2JSSyntaxException && /repeat/.test(error.message)
        ? 'repeat_limit'
        : 'unsupported',
    );
  }
}

/** The compiled pattern, or null when it can't be used. */
export function compileRulePattern(value: string): RulePattern | null {
  try {
    return compile(value);
  } catch {
    return null;
  }
}

/** Why a pattern can't be used, or null when it can. */
export function findPatternProblem(value: string): PatternProblem | null {
  try {
    compile(value);
    return null;
  } catch (error) {
    return error instanceof PatternError ? error.problem : 'unsupported';
  }
}

const compiledPatterns = new WeakMap<object, RulePattern | null>();

/**
 * The compiled pattern of a condition. Each is compiled once, however many
 * transactions it is checked against, and freed with the condition.
 */
export function patternOf(condition: { value: string }): RulePattern | null {
  let pattern = compiledPatterns.get(condition);
  if (pattern === undefined) {
    pattern = compileRulePattern(condition.value);
    compiledPatterns.set(condition, pattern);
  }
  return pattern;
}
