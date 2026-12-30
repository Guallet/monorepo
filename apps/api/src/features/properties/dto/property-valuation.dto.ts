import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDefined, IsObject, ValidateNested } from 'class-validator';
import { IsCalendarDay } from 'src/utils/calendar-day';
import { MoneyDto, MoneyRequest } from './money.dto';

export class SetPropertyValuationDto {
  @ApiProperty({
    type: () => MoneyRequest,
    description: "The value, in the property's currency",
  })
  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => MoneyRequest)
  value: MoneyRequest;
}

export class CreatePropertyValuationDto extends SetPropertyValuationDto {
  @ApiProperty({ format: 'date', description: 'The day of the valuation' })
  @IsCalendarDay()
  date: string;
}

export class PropertyValuationDto {
  @ApiProperty({ format: 'date', description: 'The day of the valuation' })
  date: string;

  @ApiProperty({ type: () => MoneyDto })
  value: MoneyDto;
}
