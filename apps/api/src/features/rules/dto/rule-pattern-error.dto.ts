import { BadRequestException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import {
  MAX_PATTERN_LENGTH,
  MAX_PATTERN_REPEATS,
  PATTERN_PROBLEMS,
  type PatternProblem,
} from '../engine';

const PROBLEM_MESSAGES: Record<PatternProblem, string> = {
  invalid_syntax: 'is not a valid regular expression',
  too_long: `is longer than ${MAX_PATTERN_LENGTH} characters`,
  lookahead: 'uses a lookahead, which is not supported',
  backreference: 'uses a backreference, which is not supported',
  repeat_limit: `repeats something more than ${MAX_PATTERN_REPEATS} times`,
  unsupported: 'uses syntax that is not supported',
};

export class RulePatternErrorDto {
  @ApiProperty({
    description: 'Position of the condition in the request, starting at 0',
  })
  conditionIndex: number;

  @ApiProperty({
    enum: PATTERN_PROBLEMS,
    description: "Why the condition's pattern can't be used",
  })
  reason: PatternProblem;
}

/** The 400 response when "matches" conditions have patterns that can't be used. */
export class InvalidRulePatternsDto {
  @ApiProperty({ example: 400 })
  statusCode: number;

  @ApiProperty({ example: 'Bad Request' })
  error: string;

  @ApiProperty({
    description: 'The problems in English, one per condition',
    type: [String],
    example: ['Condition 2 uses a lookahead, which is not supported'],
  })
  message: string[];

  @ApiProperty({
    required: false,
    type: () => [RulePatternErrorDto],
    description: 'Only present when a pattern is the reason for the error',
  })
  patternErrors?: RulePatternErrorDto[];
}

export class InvalidRulePatternsException extends BadRequestException {
  constructor(patternErrors: RulePatternErrorDto[]) {
    super({
      statusCode: 400,
      error: 'Bad Request',
      message: patternErrors.map(
        ({ conditionIndex, reason }) =>
          `Condition ${conditionIndex + 1} ${PROBLEM_MESSAGES[reason]}`,
      ),
      patternErrors,
    } satisfies InvalidRulePatternsDto);
  }
}
