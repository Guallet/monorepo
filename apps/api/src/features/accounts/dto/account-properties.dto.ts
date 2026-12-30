import { ApiProperty } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { AccountType } from '../entities/accountType.model';

export class CurrentAccountDetailsDto {
  @ApiProperty()
  @IsString()
  accountNumber: string;

  @ApiProperty()
  @IsString()
  sortCode: string;
}

export class CurrentAccountPropertiesDto {
  @ApiProperty({ type: () => CurrentAccountDetailsDto })
  @ValidateNested()
  @Type(() => CurrentAccountDetailsDto)
  details: CurrentAccountDetailsDto;

  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  overdraft?: number | null;
}

// Numeric properties are optional: the add-account form sends null for fields
// left blank, and other clients may omit them.
export class CreditCardPropertiesDto {
  @ApiProperty()
  @IsString()
  accountNumber: string;

  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  interestRate?: number | null;

  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  creditLimit?: number | null;

  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  cycleDay?: number | null;
}

export class SavingAccountPropertiesDto {
  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  interestRate?: number | null;
}

export class MortgageAccountPropertiesDto {
  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  mortgageAmount?: number | null;

  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  interestRate?: number | null;

  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  termLength?: number | null;

  /** Older versions of the apps still send it. Not saved. */
  @ApiProperty({
    type: Number,
    required: false,
    nullable: true,
    deprecated: true,
    writeOnly: true,
    description: 'Ignored. The value of a home is in its property.',
  })
  @IsOptional()
  @Transform(() => undefined)
  propertyValue?: unknown;
}

export class LoanAccountPropertiesDto {
  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  loanAmount?: number | null;

  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  interestRate?: number | null;

  @ApiProperty({ type: Number, required: false, nullable: true })
  @IsNumber()
  @IsOptional()
  termLength?: number | null;
}

export type AccountPropertiesDto =
  | CurrentAccountPropertiesDto
  | CreditCardPropertiesDto
  | SavingAccountPropertiesDto
  | MortgageAccountPropertiesDto
  | LoanAccountPropertiesDto;

export const PROPERTIES_DTO_MAP: Partial<
  Record<AccountType, new () => AccountPropertiesDto>
> = {
  [AccountType.CURRENT_ACCOUNT]: CurrentAccountPropertiesDto,
  [AccountType.CREDIT_CARD]: CreditCardPropertiesDto,
  [AccountType.SAVINGS]: SavingAccountPropertiesDto,
  [AccountType.MORTGAGE]: MortgageAccountPropertiesDto,
  [AccountType.LOAN]: LoanAccountPropertiesDto,
};
