import { Account } from 'src/features/accounts/entities/account.entity';
import { Category } from 'src/features/categories/entities/category.entity';
import { BaseDbEntity } from 'src/database/BaseDbEntity';
import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { TransactionMetadata } from './transaction-metadata.model';

@Entity('transactions')
@Index(['accountId', 'date'])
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

  @Column({ default: 1 })
  revision: number;

  // relations
  @ManyToOne(() => Account, (account) => account.transactions)
  account: Relation<Account>;

  @Column({ nullable: true })
  accountId: string;

  @ManyToOne(() => Category, (category) => category.transactions, {
    onDelete: 'SET NULL',
  })
  category: Relation<Category>;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  categoryId: string | null;
}
