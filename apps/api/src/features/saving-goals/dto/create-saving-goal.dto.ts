import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsDateString,
  IsArray,
  IsUUID,
  IsInt,
  IsISO4217CurrencyCode,
  Min,
  ArrayNotEmpty,
} from 'class-validator';
import { UpperCaseCurrency } from 'src/utils/currency-code';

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
      'The ISO 4217 code of the goal, which the linked accounts must use. Their currency by default',
    example: 'GBP',
  })
  @IsOptional()
  @UpperCaseCurrency()
  @IsISO4217CurrencyCode()
  currency?: string;

  @ApiProperty({
    required: false,
    description: 'The target date as an ISO 8601 date or date-time string',
    nullable: true,
  })
  @IsOptional()
  @IsDateString({ strict: true })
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
    description:
      'The account ids used as source for the saving goal. All must use one currency',
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  accounts: string[];
}
