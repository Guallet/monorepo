import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { IsCalendarDay } from 'src/utils/calendar-day';
import { MoneyRequest } from './money.dto';

/** The optional fields that creating and updating a property share. */
export class PropertyDetailsRequest {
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
    type: () => MoneyRequest,
    required: false,
    nullable: true,
    description: 'The price paid. Needed if there is no valuation',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => MoneyRequest)
  purchasePrice?: MoneyRequest | null;

  @ApiProperty({
    type: () => MoneyRequest,
    required: false,
    nullable: true,
    description: 'Fees and taxes paid when buying. Needs a purchase price',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => MoneyRequest)
  purchaseCosts?: MoneyRequest | null;
}
