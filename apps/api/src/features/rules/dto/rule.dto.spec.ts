import { RuleCondition } from '../entities/categorization-rule.entity';
import { RuleConditionDto } from './rule.dto';

describe('RuleConditionDto.patternProblem', () => {
  it.each([
    ['matches', 'uber(?= eats)', 'lookahead'],
    ['matches', '(?i)tesco', 'invalid_syntax'],
    ['matches', 'tesco', null],
    ['contains', '(?=', null],
  ])('for %s %s is %s', (operator, value, expected) => {
    const condition = { operator, value } as RuleCondition;

    expect(RuleConditionDto.fromEntity(condition).patternProblem).toBe(
      expected,
    );
  });
});
