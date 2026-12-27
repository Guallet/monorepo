import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  ArrayNotEmpty,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { IsStorableDate } from '../../../validation/is-storable-date';

export class UpdateSavingGoalDto {
  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false, minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  targetAmount?: number;

  @ApiProperty({
    type: String,
    description:
      'The target date as YYYY-MM-DD, with an optional ISO 8601 time; null removes it',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsStorableDate()
  targetDate?: string | null;

  @ApiProperty({
    required: false,
    minimum: 0,
    nullable: true,
    description:
      'The priority of the saving goal (lower number means higher priority)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  priority?: number;

  @ApiProperty({
    required: false,
    type: 'array',
    items: { type: 'string', format: 'uuid' },
  })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  accounts?: string[];
}
