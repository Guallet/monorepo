import { BaseDbEntity } from 'src/database/BaseDbEntity';
import {
  Column,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  ForeignKey,
} from 'typeorm';
import { User } from 'src/features/users/entities/user.entity';
import { AiAgent } from './ai-agent.entity';
import { AiProvider } from './ai-provider.enum';

@Entity('ai_provider_connections')
export class AiProviderConnection extends BaseDbEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ForeignKey(() => User, 'id', {
    name: 'ai_provider_connections_owner',
    onDelete: 'CASCADE',
  })
  @Column({ type: 'text' })
  user_id: string;

  @Column({
    type: 'enum',
    enum: AiProvider,
  })
  provider: AiProvider;

  @Column({ type: 'text' })
  display_name: string;

  @Column({ type: 'text' })
  encrypted_token: string;

  @Column({ type: 'text', nullable: true })
  token_hint: string | null;

  @OneToMany(() => AiAgent, (agent) => agent.connection)
  agents: AiAgent[];
}
