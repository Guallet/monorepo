import {
  compileRulePattern,
  findPatternProblem,
  MAX_PATTERN_LENGTH,
  patternOf,
} from './rule-pattern';

describe('compileRulePattern', () => {
  it('matches a catastrophic pattern in linear time', () => {
    // JavaScript's engine would not finish this one.
    const pattern = compileRulePattern('(a+)+$');

    expect(pattern?.test(`${'a'.repeat(10_000)}!`)).toBe(false);
    expect(pattern?.test('a'.repeat(10_000))).toBe(true);
  });

  it.each([
    ['caf[eé]', 'CAFÉ NERO'],
    [String.raw`^amzn\*`, 'AMZN*Mktp'],
    [String.raw`\btfl\b`, 'TFL.gov/cp'],
    [String.raw`(?<ref>\d{4,})`, 'Order 12345'],
    [String.raw`tfl\/|uber`, 'Uber trip'],
    [String.raw`(?<=card )\d+`, 'Card 1234'],
  ])('gives %s the result JavaScript gives', (value, text) => {
    expect(new RegExp(value, 'i').test(text)).toBe(true);
    expect(compileRulePattern(value)?.test(text)).toBe(true);
    expect(compileRulePattern(value)?.test('nothing here')).toBe(false);
  });

  // All valid in both engines, but RE2 reads them differently.
  it.each([
    [String.raw`\A`, 'an A', 'TESCO'],
    [String.raw`\z`, 'zoo', 'TESCO'],
    [String.raw`\a`, 'cafe', 'TESCO'],
    [String.raw`\QTESCO\E`, 'QTESCOE', 'TESCO'],
    [String.raw`\pL`, 'PLC', 'TESCO'],
    [String.raw`\p{L}`, 'p{l}', 'TESCO'],
    [String.raw`\x{4}`, 'xxxx', 'x'],
    [String.raw`\u{2}`, 'uu', 'u'],
    [String.raw`[[:alpha:]]`, 'a]', 'TESCO'],
    [String.raw`[\A]`, 'a', 'TESCO'],
    [String.raw`[\u0080-\uffff]`, 'é', 'TESKO'],
    [String.raw`^\s$`, '\u00a0', 'x'],
    [String.raw`^.$`, 'x', '\r'],
    [String.raw`x[^]y`, 'x\ny', 'xy'],
    [String.raw`[a-c\d-]`, '-', 'x'],
    [String.raw`\cA|\b1`, '1', 'A'],
    [String.raw`[\1]|\012`, '\n', '1'],
    // An emoji is two characters.
    ['^..$', '😀', 'x'],
    ['^.$', 'x', '😀'],
    ['^😀+$', '😀', '😀😀'],
    [String.raw`\ud83d`, '😀', '🥐'],
    ['^[^x]{2}$', '😀', 'xx'],
    // RE2 ignores case between the letters in each of these.
    [String.raw`^[\u017f-\u0180]$`, 'ſ', 's'],
    [String.raw`^[^\u017f-\u0180]$`, 's', 'ſ'],
    ['^ſ$', 'ſ', 's'],
    ['^k$', 'K', '\u212a'],
    ['^ß$', 'ß', 'ẞ'],
    ['^[à-þ]$', 'É', 'e'],
    ['^σ$', 'ς', 's'],
  ])('reads %s as JavaScript does', (value, matching, other) => {
    for (const text of [matching, other]) {
      expect(new RegExp(value, 'i').test(text)).toBe(text === matching);
      expect(compileRulePattern(value)?.test(text)).toBe(text === matching);
    }
  });

  // Never matched before either: JavaScript doesn't accept them, but RE2 does.
  it.each(['(?i)tesco', '(?P<name>tesco)', '(?U)tesco'])(
    'keeps %s from matching',
    (value) => {
      expect(compileRulePattern(value)).toBeNull();
      expect(findPatternProblem(value)).toBe('invalid_syntax');
    },
  );

  it.each([
    ['uber(?= eats)', 'lookahead'],
    ['uber(?! eats)', 'lookahead'],
    [String.raw`(\d)\1`, 'backreference'],
    [String.raw`(?<digit>\d)\k<digit>`, 'backreference'],
    ['[invalid(regex', 'invalid_syntax'],
    ['A{1001}', 'repeat_limit'],
    ['(a{1000}){1000}', 'repeat_limit'],
    ['a'.repeat(MAX_PATTERN_LENGTH + 1), 'too_long'],
    ['(?s:tesco)', 'unsupported'],
    ['(?-i:tesco)', 'unsupported'],
  ])('refuses %s with the reason', (value, reason) => {
    expect(compileRulePattern(value)).toBeNull();
    expect(findPatternProblem(value)).toBe(reason);
  });

  it('has no problem with a pattern it can use', () => {
    expect(findPatternProblem('tesco|sainsbury')).toBeNull();
  });
});

describe('patternOf', () => {
  it('compiles the pattern of a condition once', () => {
    const condition = { value: 'tesco' };

    expect(patternOf(condition)).toBe(patternOf(condition));
    expect(patternOf(condition)?.test('TESCO STORES')).toBe(true);
  });
});
