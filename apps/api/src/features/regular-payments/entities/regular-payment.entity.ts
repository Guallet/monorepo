import { BaseDbEntity } from 'src/database/BaseDbEntity';
import { Account } from 'src/features/accounts/entities/account.entity';
import { Category } from 'src/features/categories/entities/category.entity';
import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
  ForeignKey,
} from 'typeorm';
import { User } from 'src/features/users/entities/user.entity';
import type { Relation } from 'typeorm';

export enum RecurringPaymentType {
  SUBSCRIPTION = 'subscription',
  REGULAR_PAYMENT = 'regular_payment',
  REGULAR_INCOME = 'regular_income',
}

export enum RecurrenceCadence {
  WEEKLY = 'weekly',
  BIWEEKLY = 'biweekly',
  MONTHLY = 'monthly',
  QUARTERLY = 'quarterly',
  YEARLY = 'yearly',
}

@Entity('regular_payments')
export class RegularPayment extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ForeignKey(() => User, 'id', {
    name: 'regular_payments_owner',
    onDelete: 'CASCADE',
  })
  @Column()
  user_id: string;

  @Column({
    type: 'enum',
    enum: RecurringPaymentType,
  })
  type: RecurringPaymentType;

  @Column()
  name: string;

  @Column({ type: 'decimal' })
  amount: number;

  @Column()
  currency: string;

  @Column({
    type: 'enum',
    enum: RecurrenceCadence,
  })
  cadence: RecurrenceCadence;

  @Column({ type: 'date', nullable: true })
  startDate?: Date | null;

  @Column({ nullable: true })
  imageUrl?: string;

  // Category relation
  @ManyToOne(() => Category, { onDelete: 'SET NULL', nullable: true })
  category?: Relation<Category>;

  @Column({ type: 'varchar', nullable: true })
  categoryId?: string | null;

  /** The account it is paid from, or paid into for an income. */
  @ManyToOne(() => Account, { onDelete: 'SET NULL', nullable: true })
  account?: Relation<Account>;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  accountId?: string | null;
}
