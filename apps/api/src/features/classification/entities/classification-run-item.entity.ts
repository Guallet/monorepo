import { Entity, ForeignKey, Index, PrimaryColumn, Column } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ClassificationWork } from './classification-work.entity';

/**
 * Which work a requested run follows. Kept apart from the work itself so one
 * queued item can count towards every run that asked for it.
 */
@Entity('classification_run_items')
export class ClassificationRunItem {
  @PrimaryColumn('uuid') run_id: string;
  @Index()
  @ForeignKey(() => ClassificationWork, 'id', {
    name: 'classification_run_item_work',
    onDelete: 'CASCADE',
  })
  @PrimaryColumn('uuid')
  work_id: string;
  @ForeignKey(() => User, 'id', {
    name: 'classification_run_item_owner',
    onDelete: 'CASCADE',
  })
  @Column('text')
  user_id: string;
}
