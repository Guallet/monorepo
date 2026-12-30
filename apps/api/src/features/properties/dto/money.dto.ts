import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString, Length, Min } from 'class-validator';
import { UpperCaseCurrency } from 'src/utils/currency-code';

/** A money value in a request: the amount and its currency go together. */
export class PropertyMoneyRequest {
  @ApiProperty({
    minimum: 0,
    description: "At most as many decimals as the currency has: 2 for 'GBP'",
  })
  @IsNumber()
  @Min(0)
  amount: number;

  @ApiProperty({
    minLength: 3,
    maxLength: 3,
    description: 'ISO 4217 currency code',
  })
  @IsString()
  @Length(3, 3)
  @UpperCaseCurrency()
  currency: string;
}

export class PropertyMoneyDto {
  @ApiProperty()
  amount: number;

  @ApiProperty({ description: 'ISO 4217 currency code' })
  currency: string;
}
