import { ApiProperty } from '@nestjs/swagger';
import type { MoneyFlowReport } from '../models/money-flow.model';

export class MoneyFlowCategoryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;
}

export class MoneyFlowAmountDto {
  @ApiProperty()
  amount: number;

  @ApiProperty({ description: 'ISO 4217 currency code' })
  currency: string;
}

export class MoneyFlowRowDto {
  @ApiProperty({ description: 'Transaction currency code' })
  currency: string;

  @ApiProperty({ type: () => MoneyFlowCategoryDto, nullable: true })
  category: MoneyFlowCategoryDto | null;

  @ApiProperty({ type: () => MoneyFlowCategoryDto, nullable: true })
  subcategory: MoneyFlowCategoryDto | null;

  @ApiProperty({
    type: () => MoneyFlowAmountDto,
    description: 'Gross inflow',
  })
  moneyIn: MoneyFlowAmountDto;

  @ApiProperty({
    type: () => MoneyFlowAmountDto,
    description: 'Gross outflow as an unsigned amount',
  })
  moneyOut: MoneyFlowAmountDto;
}

export class MoneyFlowReportDto {
  @ApiProperty({ type: () => [MoneyFlowRowDto] })
  rows: MoneyFlowRowDto[];

  // The report sums amounts exactly as decimal strings; converting each total
  // to a number once here is the only rounding.
  static fromDomain(report: MoneyFlowReport): MoneyFlowReportDto {
    return {
      rows: report.rows.map(
        ({ currency, category, subcategory, moneyIn, moneyOut }) => ({
          currency,
          category,
          subcategory,
          moneyIn: { amount: Number(moneyIn), currency },
          moneyOut: { amount: Number(moneyOut), currency },
        }),
      ),
    };
  }
}
