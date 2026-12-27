import {
  type AST,
  RegExpParser,
  RegExpSyntaxError,
} from '@eslint-community/regexpp';

/** Why a "matches regex" pattern can't be used. */
export const PATTERN_PROBLEMS = [
  'invalid_syntax',
  'too_long',
  'lookahead',
  'backreference',
  'repeat_limit',
  'unsupported',
] as const;

export type PatternProblem = (typeof PATTERN_PROBLEMS)[number];

export class PatternError extends Error {
  constructor(readonly problem: PatternProblem) {
    super(problem);
  }
}

/*
 * RE2 differs from JavaScript in more than syntax, so both the pattern and the
 * text are rewritten for a case-sensitive RE2 match:
 *
 * - Case: the two pair some letters differently (RE2 matches `ſ` with "s").
 *   Every character is replaced by what JavaScript's `i` flag compares.
 * - Emoji: JavaScript (without the `u` flag) sees one as two halves, or
 *   surrogates, and RE2 as one character. Halves are moved to a private range
 *   of Unicode, where RE2 also sees two characters.
 */

const FIRST_SURROGATE = 0xd800;
const LAST_SURROGATE = 0xdfff;
const LAST_UNIT = 0xffff;
const SURROGATE_OFFSET = 0x100000;

/** The character that JavaScript's `i` flag compares, by the language's rule. */
function foldCase(unit: number): number {
  const upper = String.fromCharCode(unit).toUpperCase();
  const folded = upper.charCodeAt(0);
  return upper.length > 1 || (unit >= 0x80 && folded < 0x80) ? unit : folded;
}

/** Those that `foldCase` changes, in order, with the result. */
const FOLDED_UNITS = Array.from({ length: LAST_UNIT + 1 }, (_, unit) => ({
  unit,
  folded: foldCase(unit),
})).filter(({ unit, folded }) => unit !== folded);

/** The text to match with a pattern from `toRe2Syntax`. */
export function toRe2Text(text: string): string {
  return text.replace(/[a-z]+|[\u0080-\uffff]/g, (part) => {
    const unit = part.charCodeAt(0);
    if (unit < 0x80) return part.toUpperCase();
    return isSurrogate(unit)
      ? String.fromCodePoint(unit + SURROGATE_OFFSET)
      : String.fromCharCode(foldCase(unit));
  });
}

function isSurrogate(unit: number): boolean {
  return unit >= FIRST_SURROGATE && unit <= LAST_SURROGATE;
}

/** The insides of a character class, as JavaScript defines them. */
const SETS = {
  digit: { set: '0-9', negated: String.raw`\D` },
  word: { set: '0-9A-Z_a-z', negated: String.raw`\W` },
  space: {
    set: String.raw`\x{9}-\x{d}\x{20}\x{a0}\x{1680}\x{2000}-\x{200a}\x{2028}\x{2029}\x{202f}\x{205f}\x{3000}\x{feff}`,
    negated: String.raw`\x{0}-\x{8}\x{e}-\x{1f}\x{21}-\x{9f}\x{a1}-\x{167f}\x{1681}-\x{1fff}\x{200b}-\x{2027}\x{202a}-\x{202e}\x{2030}-\x{205e}\x{2060}-\x{2fff}\x{3001}-\x{fefe}\x{ff00}-\x{10ffff}`,
  },
};
const NOT_LINE_END = String.raw`[^\n\r\x{2028}\x{2029}]`;
const ANYTHING = String.raw`[\x{0}-\x{10ffff}]`;
const NOTHING = String.raw`[^\x{0}-\x{10ffff}]`;

const parser = new RegExpParser();

/**
 * Rewrites a JavaScript pattern (`i` flag, no `u` flag) in RE2 syntax with the
 * same meaning, or throws a `PatternError`. Match it with `toRe2Text`.
 *
 * The two share most syntax but not all: `\A` is the letter A in JavaScript and
 * the start of the text in RE2. So the pattern is parsed as JavaScript, and
 * every part of it written out again.
 */
export function toRe2Syntax(pattern: string): string {
  try {
    return writeAlternatives(parser.parsePattern(pattern));
  } catch (error) {
    throw error instanceof RegExpSyntaxError
      ? new PatternError('invalid_syntax')
      : error;
  }
}

function writeAlternatives(node: { alternatives: AST.Alternative[] }): string {
  return node.alternatives
    .map(({ elements }) => elements.map(writeElement).join(''))
    .join('|');
}

function writeElement(node: AST.Element): string {
  switch (node.type) {
    case 'Character':
      return writeRange(node.value, node.value);
    case 'CharacterSet':
      return node.kind === 'any' ? NOT_LINE_END : `[${writeSet(node)}]`;
    case 'CharacterClass':
      return writeClass(node);
    case 'CapturingGroup':
      // Nothing reads what it captures.
      return `(?:${writeAlternatives(node)})`;
    case 'Group':
      return writeGroup(node);
    case 'Quantifier':
      return (
        writeElement(node.element) + node.raw.slice(node.element.raw.length)
      );
    case 'Assertion':
      return writeAssertion(node);
    case 'Backreference':
      throw new PatternError('backreference');
    default:
      throw new PatternError('unsupported');
  }
}

function writeGroup(node: AST.Group): string {
  // `(?i:…)` changes nothing, as case is always ignored.
  if (node.modifiers && !/^i?$/.test(node.modifiers.add.raw)) {
    throw new PatternError('unsupported');
  }
  if (node.modifiers?.remove?.raw) throw new PatternError('unsupported');
  return `(?:${writeAlternatives(node)})`;
}

function writeAssertion(node: AST.Assertion): string {
  switch (node.kind) {
    case 'start':
      return '^';
    case 'end':
      return '$';
    case 'word':
      return node.negate ? String.raw`\B` : String.raw`\b`;
    case 'lookbehind':
      return `(?<${node.negate ? '!' : '='}${writeAlternatives(node)})`;
    case 'lookahead':
      throw new PatternError('lookahead');
  }
}

function writeClass({ negate, elements }: AST.CharacterClass): string {
  if (elements.length === 0) return negate ? ANYTHING : NOTHING;
  const set = elements.map((element: AST.CharacterClassElement) => {
    switch (element.type) {
      case 'Character':
        return writeRange(element.value, element.value);
      case 'CharacterClassRange':
        return writeRange(element.min.value, element.max.value);
      case 'CharacterSet':
        return writeSet(element);
      default:
        throw new PatternError('unsupported');
    }
  });
  return `[${negate ? '^' : ''}${set.join('')}]`;
}

function writeSet(node: AST.CharacterSet): string {
  if (node.kind === 'any' || node.kind === 'property') {
    throw new PatternError('unsupported');
  }
  return SETS[node.kind][node.negate ? 'negated' : 'set'];
}

/**
 * The characters `from` to `to` after `toRe2Text`, for the inside of a class.
 * A single character can also stand on its own.
 */
function writeRange(from: number, to: number): string {
  if (from === to) {
    const unit = foldCase(from);
    return writeCode(isSurrogate(unit) ? unit + SURROGATE_OFFSET : unit);
  }

  // Those that `foldCase` changes can stay: they are never in the text.
  const ranges = [[from, Math.min(to, FIRST_SURROGATE - 1)]];
  const surrogates = [
    Math.max(from, FIRST_SURROGATE),
    Math.min(to, LAST_SURROGATE),
  ];
  ranges.push(surrogates.map((unit) => unit + SURROGATE_OFFSET));
  ranges.push([Math.max(from, LAST_SURROGATE + 1), to]);

  const foldedOutside = FOLDED_UNITS.filter(
    ({ unit, folded }) =>
      unit >= from && unit <= to && (folded < from || folded > to),
  ).map(({ folded }) => folded);
  for (const folded of [...new Set(foldedOutside)].sort((a, b) => a - b)) {
    const last = ranges[ranges.length - 1];
    if (last && last[1] === folded - 1) last[1] = folded;
    else ranges.push([folded, folded]);
  }

  return ranges
    .filter(([first, last]) => first <= last)
    .map(([first, last]) => `${writeCode(first)}-${writeCode(last)}`)
    .join('');
}

function writeCode(code: number): string {
  return String.raw`\x{${code.toString(16)}}`;
}
