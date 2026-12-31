import { ApiProperty } from '@nestjs/swagger';

export class CashflowDataDto {
  @ApiProperty()
  year: number;
  @ApiProperty()
  totalTransactions: number;
  @ApiProperty({
    type: () => [CategoryDataRowDto],
    description:
      'The rows of each currency with transactions, sorted by currency. ' +
      'Only rows of the same currency can be added up',
  })
  data: CategoryDataRowDto[];
}

export class CategoryDataRowDto {
  @ApiProperty({
    description: 'Currency of the values, also in the subcategories',
    example: 'GBP',
  })
  currency: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  categoryId: string | null;
  @ApiProperty()
  categoryName: string;
  @ApiProperty()
  isParent: boolean;
  @ApiProperty()
  totalTransactions: number;
  @ApiProperty({
    type: [String],
    minItems: 12,
    maxItems: 12,
    description:
      'Total of each month from January, with the decimals of the currency',
    example: Array(12).fill('0.00'),
  })
  values: string[];
  @ApiProperty({ type: () => [SubCategoryDataRow] })
  subcategories: SubCategoryDataRow[];
}

export class SubCategoryDataRow {
  @ApiProperty({ format: 'uuid' })
  categoryId: string;
  @ApiProperty()
  categoryName: string;
  @ApiProperty()
  totalTransactions: number;
  @ApiProperty({
    type: [String],
    minItems: 12,
    maxItems: 12,
    description:
      'Total of each month from January, with the decimals of the currency',
    example: Array(12).fill('0.00'),
  })
  values: string[];
}
