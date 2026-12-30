import { BaseDbEntity } from 'src/database/BaseDbEntity';
import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  ForeignKey,
} from 'typeorm';
import { User } from 'src/features/users/entities/user.entity';
import type { Relation } from 'typeorm';
import { AiChatSession } from './ai-chat-session.entity';

export type AiChatMessageRole = 'user' | 'assistant';

@Entity('ai_chat_messages')
export class AiChatMessage extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ForeignKey(() => User, 'id', {
    name: 'ai_chat_messages_owner',
    onDelete: 'CASCADE',
  })
  @Column({ type: 'text' })
  user_id: string;

  @Column({ type: 'uuid' })
  session_id: string;

  @ManyToOne(() => AiChatSession, (session) => session.messages, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'session_id' })
  session: Relation<AiChatSession>;

  @Column({ type: 'text' })
  role: AiChatMessageRole;

  @Column({ type: 'text' })
  content: string;
}
