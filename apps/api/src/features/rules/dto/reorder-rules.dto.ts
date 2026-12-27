import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray } from 'class-validator';
import { MAX_RULES_PER_USER, MAX_CONDITIONS_PER_RULE } from '../constants';

export class ReorderRulesDto {
  @ApiProperty({
    type: [String],
    minItems: 1,
    description: 'Array of rule IDs in the desired order',
    example: ['uuid-1', 'uuid-2', 'uuid-3'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_RULES_PER_USER, {
    message: `Too many rules. Maximum allowed: ${MAX_RULES_PER_USER}`,
  })
  ruleIds: string[];
}

export class ReorderConditionsDto {
  @ApiProperty({
    type: [String],
    minItems: 1,
    description: 'Array of condition IDs in the desired order',
    example: ['uuid-1', 'uuid-2', 'uuid-3'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_CONDITIONS_PER_RULE, {
    message: `Too many conditions. Maximum allowed: ${MAX_CONDITIONS_PER_RULE}`,
  })
  conditionIds: string[];
}
