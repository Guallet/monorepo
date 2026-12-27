import {
  compileRulePattern,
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

  it.each([
    ['a lookahead', 'uber(?= eats)'],
    ['a negative lookahead', 'uber(?! eats)'],
    ['a backreference', String.raw`(\d)\1`],
    ['invalid syntax', '[invalid(regex'],
    ['a huge repeat count', '(a{1000}){1000}'],
    ['too long a pattern', 'a'.repeat(MAX_PATTERN_LENGTH + 1)],
  ])('refuses %s', (_name, value) => {
    expect(compileRulePattern(value)).toBeNull();
  });
});

describe('patternOf', () => {
  it('compiles the pattern of a condition once', () => {
    const condition = { value: 'tesco' };

    expect(patternOf(condition)).toBe(patternOf(condition));
    expect(patternOf(condition)?.test('TESCO STORES')).toBe(true);
  });
});
