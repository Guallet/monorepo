import { BaseDbEntity } from 'src/database/BaseDbEntity';
import { Account } from 'src/features/accounts/entities/account.entity';
import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  ForeignKey,
} from 'typeorm';
import { User } from 'src/features/users/entities/user.entity';

@Entity('institutions')
export class Institution extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'varchar', nullable: true })
  image_src?: string | null;

  // If this is not null, it's because the user created this manually
  @ForeignKey(() => User, 'id', {
    name: 'institutions_owner',
    onDelete: 'CASCADE',
  })
  @Column({ nullable: true })
  user_id?: string;

  @Column('simple-array', { nullable: true })
  countries: string[];

  // relations
  @OneToMany(() => Account, (account) => account.institution)
  accounts: Account[];
}
