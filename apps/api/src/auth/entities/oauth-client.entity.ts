import { User } from 'src/features/users/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';

/**
 * The columns this API reads from Better Auth's OAuth client table. Better
 * Auth owns the schema and the writes, so this mapping is partial and never
 * synchronised. It also lives outside `features/`, where the migration CLI
 * looks for entities, so a generated migration cannot drop the other columns.
 */
@Entity({ name: 'oauthClient', synchronize: false })
export class OAuthClient {
  @PrimaryColumn('text')
  id: string;

  @Column('text', { unique: true })
  clientId: string;

  @Column('boolean', { nullable: true })
  disabled: boolean | null;

  /** The Guallet user who registered the client, if any. */
  @Column('text', { nullable: true })
  userId: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'userId' })
  user: Relation<User> | null;
}
