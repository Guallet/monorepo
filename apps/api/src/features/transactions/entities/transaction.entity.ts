import { Account } from 'src/features/accounts/entities/account.entity';
import { Category } from 'src/features/categories/entities/category.entity';
import { BaseDbEntity } from 'src/database/BaseDbEntity';
import { NordigenTransactionDto } from 'src/features/nordigen/dto/nordigen-transaction.dto';
import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { TransactionMetadata } from './transaction-metadata.model';

function utcCalendarDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const isValid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return isValid ? date : null;
}

function parseNordigenBookingDate(value: string | undefined): Date | null {
  if (!value) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  return utcCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]));
}

function parseNordigenBookingDateTime(value: string | undefined): Date | null {
  if (!value) return null;

  // Require an explicit offset so the instant does not depend on server time.
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.exec(
      value,
    );
  if (!match) return null;
  if (!utcCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]))) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseNordigenDate(
  transaction: Pick<
    NordigenTransactionDto,
    'transactionId' | 'bookingDate' | 'bookingDateTime'
  >,
): Date {
  const date =
    parseNordigenBookingDateTime(transaction.bookingDateTime) ??
    parseNordigenBookingDate(transaction.bookingDate);
  if (!date) {
    throw new Error(
      `Nordigen transaction ${transaction.transactionId} has no valid bookingDateTime or bookingDate`,
    );
  }
  return date;
}

@Entity('transactions')
export class Transaction extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  description: string;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'decimal' })
  amount: number;

  @Column()
  currency: string;

  @Column()
  date: Date;

  @Index()
  @Column({ nullable: true, unique: true })
  // NOTE: In theory, we don't need this as it's already in the metadata
  // but it's useful for improving performance and make queries easier
  externalId: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata: TransactionMetadata | null;

  // relations
  @ManyToOne(() => Account, (account) => account.transactions)
  account: Relation<Account>;

  @Column({ nullable: true })
  accountId: string;

  @ManyToOne(() => Category, (category) => category.transactions, {
    onDelete: 'SET NULL',
  })
  category: Relation<Category>;

  @Column({ type: 'uuid', nullable: true })
  categoryId: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  inboxConfirmedAt: Date | null;

  // Mappers
  static fromNordigenDto(
    account_id: string,
    nordigenTransaction: NordigenTransactionDto,
  ) {
    const entity = new Transaction();
    entity.metadata = {
      provider: 'nordigen',
      data: nordigenTransaction,
    };
    entity.externalId = nordigenTransaction.transactionId;
    entity.amount = Number(nordigenTransaction.transactionAmount.amount);
    entity.currency = nordigenTransaction.transactionAmount.currency;
    entity.accountId = account_id;
    entity.date = parseNordigenDate(nordigenTransaction);

    entity.description = nordigenTransaction.remittanceInformationUnstructured;

    return entity;
  }
}
