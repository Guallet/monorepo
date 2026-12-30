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
import { PropertyDetailsRequest } from './property-details.dto';
import { CreatePropertyValuationDto } from './property-valuation.dto';

export class CreatePropertyDto extends PropertyDetailsRequest {
  @ApiProperty({
    description: 'The name of the property',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    type: () => CreatePropertyValuationDto,
    required: false,
    nullable: true,
    description: 'A first valuation. Needed if there is no purchase price',
  })
  @IsOptional()
  @IsObject()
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
