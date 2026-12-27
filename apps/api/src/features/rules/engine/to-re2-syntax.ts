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

const LINE_ENDS = String.raw`\n\r\x{2028}\x{2029}`;

/** What JavaScript's `\s` matches; RE2's covers only part of it. */
const SPACE = String.raw`\t-\r \x{a0}\x{1680}\x{2000}-\x{200a}\x{2028}\x{2029}\x{202f}\x{205f}\x{3000}\x{feff}`;
const NOT_SPACE = String.raw`\x00-\x08\x0e-\x1f!-\x{9f}\x{a1}-\x{167f}\x{1681}-\x{1fff}\x{200b}-\x{2027}\x{202a}-\x{202e}\x{2030}-\x{205e}\x{2060}-\x{2fff}\x{3001}-\x{fefe}\x{ff00}-\x{10ffff}`;

const CONTROL_ESCAPES: Record<string, number> = {
  t: 9,
  n: 10,
  v: 11,
  f: 12,
  r: 13,
};

/**
 * RE2 ignores case between these and a plain letter (`ſ` and `s`, the Kelvin
 * sign and `k`). JavaScript doesn't, so a range such as `[\u0080-\uffff]` must
 * not contain them, or it would match "s" and "k".
 */
const LETTER_LOOKALIKES = [0x17f, 0x212a];

/** One code point, or the inside of a character class such as `\d`. */
type Atom = { code: number } | { set: string };

/**
 * Rewrites a JavaScript pattern (no `u` flag) in RE2 syntax with the same
 * meaning, or throws a `PatternError`.
 *
 * The two share most syntax but not all: `\A` is the letter A in JavaScript and
 * the start of the text in RE2. So nothing is passed on unless it is known to
 * mean the same. `pattern` must be valid JavaScript.
 */
export function toRe2Syntax(pattern: string): string {
  let position = 0;
  let output = '';

  const rest = () => pattern.slice(position);
  const take = (regex: RegExp): RegExpExecArray | null => {
    const found = regex.exec(rest());
    if (found) position += found[0].length;
    return found;
  };

  const readEscape = (inClass: boolean): Atom => {
    position += 1; // The backslash.
    const hex = take(/^(?:x([\dA-Fa-f]{2})|u([\dA-Fa-f]{4}))/);
    if (hex) return { code: Number.parseInt(hex[1] ?? hex[2], 16) };
    const control = take(/^c([A-Za-z])/);
    if (control) return { code: (control[1].codePointAt(0) ?? 0) % 32 };
    if (take(/^0(?!\d)/)) return { code: 0 };
    if (/^\d/.test(rest())) {
      throw new PatternError(inClass ? 'unsupported' : 'backreference');
    }
    if (rest().startsWith('c')) throw new PatternError('unsupported');

    const code = readCodePoint();
    const char = String.fromCodePoint(code);
    if (char === 's') return { set: SPACE };
    if (char === 'S') return { set: NOT_SPACE };
    if ('dDwW'.includes(char)) return { set: `\\${char}` };
    if (char === 'k' && /\(\?<[^=!]/.test(pattern)) {
      throw new PatternError('backreference');
    }
    // Any other escaped character is that character.
    return { code: CONTROL_ESCAPES[char] ?? code };
  };

  const readCodePoint = (): number => {
    const code = pattern.codePointAt(position) ?? 0;
    position += code > 0xffff ? 2 : 1;
    return code;
  };

  const readClassAtom = (): Atom => {
    if (take(/^\\b/)) return { code: 8 };
    return pattern[position] === '\\'
      ? readEscape(true)
      : { code: readCodePoint() };
  };

  const readClass = (): string => {
    const negated = take(/^\[(\^?)/)?.[1] === '^';
    let set = '';
    while (pattern[position] !== ']') {
      const from = readClassAtom();
      if ('set' in from || !/^-[^\]]/.test(rest())) {
        set += writeAtom(from);
        continue;
      }
      position += 1; // The hyphen.
      const to = readClassAtom();
      // A set can't end a range, so the hyphen is an ordinary character.
      set +=
        'set' in to
          ? writeAtom(from) + writeCode(45) + to.set
          : writeRange(from.code, to.code);
    }
    position += 1;
    if (set) return `[${negated ? '^' : ''}${set}]`;
    // `[]` matches nothing and `[^]` anything.
    return negated
      ? String.raw`[\x00-\x{10ffff}]`
      : String.raw`[^\x00-\x{10ffff}]`;
  };

  const readGroup = (): string => {
    if (/^\(\?[=!]/.test(rest())) throw new PatternError('lookahead');
    // Names play no part in matching, and RE2 allows fewer of them.
    if (take(/^\(\?<[^=!>][^>]*>/)) return '(';
    const special = take(/^\((?:\?(?:<[=!]|i:|-i:|:))?/);
    if (!special || rest().startsWith('?')) {
      throw new PatternError('unsupported');
    }
    return special[0];
  };

  while (position < pattern.length) {
    const char = pattern[position];
    const same = take(/^(?:\\[bB]|[)|*+?^$]|\{\d+(?:,\d*)?\})/);
    if (same) output += same[0];
    else if (char === '(') output += readGroup();
    else if (char === '[') output += readClass();
    else if (char === '.') {
      position += 1;
      output += `[^${LINE_ENDS}]`;
    } else {
      const atom =
        char === '\\' ? readEscape(false) : { code: readCodePoint() };
      output += 'set' in atom ? `[${atom.set}]` : writeAtom(atom);
    }
  }
  return output;
}

function writeAtom(atom: Atom): string {
  return 'set' in atom ? atom.set : writeCode(atom.code);
}

function writeRange(from: number, to: number): string {
  const inside = LETTER_LOOKALIKES.find((code) => from <= code && code <= to);
  if (inside === undefined || from === to) {
    return from === to
      ? writeCode(from)
      : `${writeCode(from)}-${writeCode(to)}`;
  }
  return (
    (from < inside ? writeRange(from, inside - 1) : '') +
    (inside < to ? writeRange(inside + 1, to) : '')
  );
}

function writeCode(code: number): string {
  // Half of an emoji: RE2 only knows whole characters.
  if (code >= 0xd800 && code <= 0xdfff) throw new PatternError('unsupported');
  const char = String.fromCodePoint(code);
  return /[\da-z]/i.test(char) ? char : String.raw`\x{${code.toString(16)}}`;
}
