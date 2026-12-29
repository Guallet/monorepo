import { ApiProperty } from '@nestjs/swagger';
import { Transaction } from '../entities/transaction.entity';
import { TransactionsQueryFilter } from './transaction.query';

export class TransactionDto {
  @ApiProperty()
  id: string;
  @ApiProperty()
  accountId: string;
  @ApiProperty()
  description: string;
  @ApiProperty({ type: String, nullable: true })
  notes: string | null;
  @ApiProperty()
  amount: number;
  @ApiProperty()
  currency: string;
  @ApiProperty({ type: String, format: 'date-time' })
  date: Date;
  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
  })
  categoryId: string | null;

  static fromDomain(domain: Transaction): TransactionDto {
    return {
      id: domain.id,
      accountId: domain.accountId,
      amount: Number(domain.amount),
      currency: domain.currency,
      date: domain.date,
      description: domain.description,
      notes: domain.notes,
      categoryId: domain.categoryId,
    };
  }
}

/** Income and spending in one currency, across every matching transaction. */
export class TransactionTotalsDto {
  @ApiProperty({ example: 'GBP' })
  currency: string;
  @ApiProperty({ description: 'Sum of the positive amounts' })
  income: number;
  @ApiProperty({
    description: 'Sum of the negative amounts, as a positive number',
  })
  spending: number;
}

export class TransactionsResultMetadataDto {
  @ApiProperty()
  total: number;
  @ApiProperty()
  page: number;
  @ApiProperty()
  pageSize: number;
  @ApiProperty()
  hasMore: boolean;
  @ApiProperty({
    type: () => [TransactionTotalsDto],
    required: false,
    description:
      'Totals per currency across every transaction that matches the filters, not only this page. Present only when includeTotals=true',
  })
  totals?: TransactionTotalsDto[];
  @ApiProperty({
    type: Object,
    additionalProperties: true,
    description: 'Normalized transaction query filters',
  })
  query: TransactionsQueryFilter;
}

export class TransactionsResultDto {
  @ApiProperty({ type: () => TransactionsResultMetadataDto })
  meta: TransactionsResultMetadataDto;
  @ApiProperty({ type: () => [TransactionDto] })
  transactions: TransactionDto[];

  static fromDomain({
    transactions,
    total,
    totals,
    hasMore,
    query,
  }: {
    transactions: Transaction[];
    total: number;
    totals?: TransactionTotalsDto[];
    hasMore: boolean;
    query: TransactionsQueryFilter;
  }): TransactionsResultDto {
    if (!query) {
      query = {
        page: 1,
        pageSize: 50,
      };
    }
    const { page = 1, pageSize = 50 } = query;
    return {
      meta: {
        total: total,
        page: page,
        pageSize: pageSize,
        hasMore: hasMore,
        ...(totals && { totals: totals }),
        query: query,
      },
      transactions: transactions.map((x) => TransactionDto.fromDomain(x)),
    };
  }
}
