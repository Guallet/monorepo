import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  ArrayNotEmpty,
  IsDateString,
  IsInt,
  IsISO4217CurrencyCode,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { UpperCaseCurrency } from 'src/utils/currency-code';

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
    required: false,
    description:
      'The ISO 4217 code of the goal. The linked accounts must use it, so send accounts too if they change',
    example: 'GBP',
  })
  @IsOptional()
  @UpperCaseCurrency()
  @IsISO4217CurrencyCode()
  currency?: string;

  @ApiProperty({
    type: String,
    description:
      'The target date as an ISO 8601 date or date-time string; null removes it',
    required: false,
    nullable: true,
  })
  @IsOptional()
  @IsDateString({ strict: true })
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
