import { RE2JS } from 're2js';

/** A compiled "matches regex" pattern. */
export type RulePattern = Pick<RE2JS, 'test'>;

/** Long enough for a list of merchants; bounds the work one pattern can do. */
export const MAX_PATTERN_LENGTH = 2000;

/**
 * Compiles a user's pattern, or returns null when it can't be used: it is not a
 * valid regular expression, is too long, or needs something RE2 leaves out
 * (lookaheads, backreferences, very large repeat counts).
 *
 * Users write these patterns, so they never run in JavaScript's own engine: a
 * pattern like `(a+)+$` can block the process there. RE2 matches in time linear
 * in the text. The `RegExp` is only parsed, which keeps JavaScript's syntax.
 */
export function compileRulePattern(value: string): RulePattern | null {
  if (value.length > MAX_PATTERN_LENGTH) return null;
  try {
    return RE2JS.compile(
      RE2JS.translateRegExp(new RegExp(value, 'i')),
      RE2JS.LOOKBEHINDS,
    );
  } catch {
    return null;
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
