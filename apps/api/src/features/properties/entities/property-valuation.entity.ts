import {
  Column,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { Relation } from 'typeorm';
import { BaseDbEntity } from 'src/database/BaseDbEntity';
import { Property } from './property.entity';

/** What a property was worth on a day. */
@Entity('property_valuations')
@Unique(['propertyId', 'date'])
export class PropertyValuation extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Property, (property) => property.valuations, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  property: Relation<Property>;

  @Column({ type: 'uuid' })
  propertyId: string;

  /** `YYYY-MM-DD` */
  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'decimal' })
  amount: number;

  @Column({ type: 'text' })
  currency: string;
}
