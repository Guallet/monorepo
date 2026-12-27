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

  @Column('text', { nullable: true })
  name: string | null;

  /** The app's home page. */
  @Column('text', { nullable: true })
  uri: string | null;

  /** URL of the privacy policy. */
  @Column('text', { nullable: true })
  policy: string | null;

  /** URL of the terms of service. */
  @Column('text', { nullable: true })
  tos: string | null;

  @Column('jsonb')
  redirectUris: string[];

  /** `none` for public clients, which have no secret. */
  @Column('text', { nullable: true })
  tokenEndpointAuthMethod: string | null;

  @Column('timestamptz', { nullable: true })
  createdAt: Date | null;

  @Column('timestamptz', { nullable: true })
  updatedAt: Date | null;

  @Column('boolean', { nullable: true })
  disabled: boolean | null;

  /** The Guallet user who registered the client, if any. */
  @Column('text', { nullable: true })
  userId: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'userId' })
  user: Relation<User> | null;
}
