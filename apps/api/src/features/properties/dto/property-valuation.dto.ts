import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDefined, ValidateNested } from 'class-validator';
import { IsCalendarDay } from 'src/utils/calendar-day';
import { PropertyMoneyDto, PropertyMoneyRequest } from './money.dto';

export class SetPropertyValuationDto {
  @ApiProperty({
    type: () => PropertyMoneyRequest,
    description: "The value, in the property's currency",
  })
  @IsDefined()
  @ValidateNested()
  @Type(() => PropertyMoneyRequest)
  value: PropertyMoneyRequest;
}

export class CreatePropertyValuationDto extends SetPropertyValuationDto {
  @ApiProperty({ format: 'date', description: 'The day of the valuation' })
  @IsCalendarDay()
  date: string;
}

export class PropertyValuationDto {
  @ApiProperty({ format: 'date', description: 'The day of the valuation' })
  date: string;

  @ApiProperty({ type: () => PropertyMoneyDto })
  value: PropertyMoneyDto;
}
