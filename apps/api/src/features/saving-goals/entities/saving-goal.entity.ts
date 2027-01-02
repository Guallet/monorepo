import { BaseDbEntity } from 'src/database/BaseDbEntity';
import { Column, Entity, PrimaryGeneratedColumn, ForeignKey } from 'typeorm';
import { User } from 'src/features/users/entities/user.entity';

@Entity('saving_goals')
export class SavingGoal extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ type: 'decimal' })
  target_amount: number;

  /** ISO 4217. The target and the balances that count towards it use it. */
  @Column()
  currency: string;

  @Column({ type: 'timestamp', nullable: true })
  target_date?: Date | null;

  @Column({ nullable: true })
  priority?: number;

  // Should be this a proper ManyToMany relation?
  // Keep it as simple array for now
  // Accounts used as source for the saving goal
  @Column('simple-array')
  accounts: string[];

  @ForeignKey(() => User, 'id', {
    name: 'saving_goals_owner',
    onDelete: 'CASCADE',
  })
  @Column()
  userId: string;
}
