import { BaseDbEntity } from 'src/database/BaseDbEntity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  ForeignKey,
} from 'typeorm';
import { User } from 'src/features/users/entities/user.entity';
import type { Relation } from 'typeorm';
import { AiAgent } from './ai-agent.entity';
import { AiChatMessage } from './ai-chat-message.entity';

@Entity('ai_chat_sessions')
export class AiChatSession extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ForeignKey(() => User, 'id', {
    name: 'ai_chat_sessions_owner',
    onDelete: 'CASCADE',
  })
  @Column({ type: 'text' })
  user_id: string;

  @Column({ type: 'uuid' })
  agent_id: string;

  @ManyToOne(() => AiAgent, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'agent_id' })
  agent: Relation<AiAgent>;

  @Column({ type: 'text' })
  title: string;

  @OneToMany(() => AiChatMessage, (message) => message.session)
  messages: Relation<AiChatMessage[]>;
}
