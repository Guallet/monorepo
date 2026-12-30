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
import { CreatePropertyValuationDto } from './property-valuation.dto';

export class CreatePropertyDto {
  @ApiProperty({
    description: 'The name of the property',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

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
    type: () => CreatePropertyValuationDto,
    required: false,
    nullable: true,
    description: 'A first valuation. Needed if there is no purchase price',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => CreatePropertyValuationDto)
  valuation?: CreatePropertyValuationDto | null;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    required: false,
    description:
      'The mortgage accounts on the property, in the currency of the property. Tokens also need the accounts:read scope for this',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @IsUUID(undefined, { each: true })
  mortgageIds?: string[];
}
