import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { IsCalendarDay } from 'src/utils/calendar-day';
import { PropertyMoneyRequest } from './money.dto';

/** Omitted fields keep their value; null clears the ones that allow it. */
export class UpdatePropertyDto {
  @ApiProperty({
    required: false,
    description: 'The name of the property',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  name?: string;

  @ApiProperty({
    type: String,
    required: false,
    nullable: true,
    description: 'The address, as free text',
  })
  @IsOptional()
  @IsString()
  address?: string | null;

  @ApiProperty({
    type: String,
    required: false,
    nullable: true,
    description: 'Free-text notes',
  })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiProperty({
    type: String,
    format: 'date',
    required: false,
    nullable: true,
    description: 'The day it was bought',
  })
  @IsOptional()
  @IsCalendarDay()
  purchaseDate?: string | null;

  @ApiProperty({
    type: () => PropertyMoneyRequest,
    required: false,
    nullable: true,
    description: 'The price paid. Needed if there is no valuation',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PropertyMoneyRequest)
  purchasePrice?: PropertyMoneyRequest | null;

  @ApiProperty({
    type: () => PropertyMoneyRequest,
    required: false,
    nullable: true,
    description: 'Fees and taxes paid when buying. Needs a purchase price',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PropertyMoneyRequest)
  purchaseCosts?: PropertyMoneyRequest | null;

  @ApiProperty({
    type: String,
    format: 'date',
    required: false,
    nullable: true,
    description:
      'The day it was sold. Set it together with the sale price; null for both undoes the sale',
  })
  @IsOptional()
  @IsCalendarDay()
  saleDate?: string | null;

  @ApiProperty({
    type: () => PropertyMoneyRequest,
    required: false,
    nullable: true,
    description: 'The price it was sold for',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => PropertyMoneyRequest)
  salePrice?: PropertyMoneyRequest | null;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    required: false,
    description:
      'The mortgage accounts on the property, replacing the current ones, in the currency of the property. Tokens also need the accounts:read scope for this',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @IsUUID(undefined, { each: true })
  mortgageIds?: string[];
}
