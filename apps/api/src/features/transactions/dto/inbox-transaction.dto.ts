import { SuggestionDto } from '../../classification/dto/classification.dto';
import { ApiProperty } from '@nestjs/swagger';
import { InboxTransaction } from '../entities/inbox-transaction.model';

export class InboxTransactionDto {
  @ApiProperty({ required: false, type: () => SuggestionDto })
  suggestion?: SuggestionDto;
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
    required: false,
    format: 'uuid',
    description:
      'Category suggested by the first matching active categorisation rule',
  })
  processedCategoryId?: string;
  @ApiProperty({
    required: false,
    format: 'uuid',
    description: 'Rule that produced processedCategoryId',
  })
  ruleId?: string;

  static fromDomain(domain: InboxTransaction): InboxTransactionDto {
    return {
      suggestion: domain.suggestion,
      id: domain.id,
      accountId: domain.accountId,
      amount: Number(domain.amount),
      currency: domain.currency,
      date: domain.date,
      description: domain.description,
      notes: domain.notes,
      processedCategoryId: domain.processed_category_id,
      ruleId: domain.rule_id,
    };
  }
}

export class InboxTransactionsResultMetadataDto {
  @ApiProperty()
  total: number;
  @ApiProperty()
  page: number;
  @ApiProperty()
  pageSize: number;
  @ApiProperty()
  hasMore: boolean;
}

export class InboxTransactionsResultDto {
  @ApiProperty({ type: () => InboxTransactionsResultMetadataDto })
  meta: InboxTransactionsResultMetadataDto;
  @ApiProperty({ type: () => [InboxTransactionDto] })
  transactions: InboxTransactionDto[];

  static fromDomain({
    transactions,
    total,
    page,
    pageSize,
  }: {
    transactions: InboxTransaction[];
    total: number;
    page: number;
    pageSize: number;
  }): InboxTransactionsResultDto {
    return {
      meta: {
        total: total,
        page: page,
        pageSize: pageSize,
        hasMore: total > page * pageSize,
      },
      transactions: transactions.map((x) => InboxTransactionDto.fromDomain(x)),
    };
  }
}
