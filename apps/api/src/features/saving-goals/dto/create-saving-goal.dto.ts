import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsArray,
  IsUUID,
  IsInt,
  Min,
  ArrayNotEmpty,
} from 'class-validator';
import { IsStorableDate } from '../../../validation/is-storable-date';

export class CreateSavingGoalDto {
  @ApiProperty({ description: 'The name of the saving goal' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    required: false,
    description: 'The description of the saving goal',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'The target amount to be saved' })
  @IsNumber()
  @Min(0)
  targetAmount: number;

  @ApiProperty({
    required: false,
    description:
      'The target date as YYYY-MM-DD, with an optional ISO 8601 time',
    nullable: true,
  })
  @IsOptional()
  @IsStorableDate()
  targetDate?: string;

  @ApiProperty({
    required: false,
    description:
      'The priority of the saving goal (lower number means higher priority)',
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  priority?: number;

  @ApiProperty({
    type: 'array',
    items: { type: 'string', format: 'uuid' },
    description: 'The account ids used as source for the saving goal',
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  accounts: string[];
}
