import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { IsCalendarDay } from 'src/utils/calendar-day';
import { MoneyRequest } from './money.dto';
import { PropertyDetailsRequest } from './property-details.dto';

/** Omitted fields keep their value; null clears the ones that allow it. */
export class UpdatePropertyDto extends PropertyDetailsRequest {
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
    type: () => MoneyRequest,
    required: false,
    nullable: true,
    description: 'The price it was sold for',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => MoneyRequest)
  salePrice?: MoneyRequest | null;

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
