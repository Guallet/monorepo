import { BaseDbEntity } from 'src/database/BaseDbEntity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  ManyToMany,
  ForeignKey,
} from 'typeorm';
import { User } from 'src/features/users/entities/user.entity';
import { Budget } from 'src/features/budgets/entities/budget.entity';

@Entity('categories')
export class Category extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_categories' })
  id: string;

  @ForeignKey(() => User, 'id', {
    name: 'categories_owner',
    onDelete: 'CASCADE',
  })
  @Column()
  user_id: string;

  @Column()
  name: string;

  @Column()
  icon: string;

  @Column()
  colour: string;

  @Column({ type: 'varchar', nullable: true })
  parentId?: string | null;

  // Relations
  @ManyToOne(() => Category, (category) => category.children, {
    onDelete: 'CASCADE',
  })
  parent: Category | null;

  @OneToMany(() => Category, (category) => category.parent, {
    onDelete: 'SET NULL',
  })
  children: Category[];

  @OneToMany(() => Transaction, (transaction) => transaction.category, {
    onDelete: 'SET NULL',
  })
  transactions: Transaction[];

  @ManyToMany(() => Budget, (budget) => budget.categories)
  budgets: Budget[];
}
