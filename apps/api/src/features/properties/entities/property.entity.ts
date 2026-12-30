import {
  Column,
  Entity,
  ForeignKey,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { BaseDbEntity } from 'src/database/BaseDbEntity';
import { Account } from 'src/features/accounts/entities/account.entity';
import { User } from 'src/features/users/entities/user.entity';
import { PropertyValuation } from './property-valuation.entity';

/**
 * Real estate the user owns or owned. Each money value has an amount and a
 * currency column, both null when it is not known. `PropertiesService` keeps
 * all of a property's money, and its mortgages, in one currency.
 */
@Entity('properties')
export class Property extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ForeignKey(() => User, 'id', {
    name: 'properties_owner',
    onDelete: 'CASCADE',
  })
  @Index()
  @Column()
  user_id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  /** Days are `YYYY-MM-DD` strings. */
  @Column({ type: 'date', nullable: true })
  purchase_date: string | null;

  @Column({ type: 'decimal', nullable: true })
  purchase_price_amount: number | null;

  @Column({ type: 'text', nullable: true })
  purchase_price_currency: string | null;

  /** Fees and taxes paid when buying. */
  @Column({ type: 'decimal', nullable: true })
  purchase_costs_amount: number | null;

  @Column({ type: 'text', nullable: true })
  purchase_costs_currency: string | null;

  /** Set together with the sale price: the property is sold. */
  @Column({ type: 'date', nullable: true })
  sale_date: string | null;

  @Column({ type: 'decimal', nullable: true })
  sale_price_amount: number | null;

  @Column({ type: 'text', nullable: true })
  sale_price_currency: string | null;

  @OneToMany(() => PropertyValuation, (valuation) => valuation.property)
  valuations: Relation<PropertyValuation>[];

  @OneToMany(() => Account, (account) => account.property)
  mortgages: Relation<Account>[];
}
