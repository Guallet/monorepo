import { User } from 'src/features/users/entities/user.entity';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { OAuthClient } from './oauth-client.entity';

/**
 * The columns this API reads from Better Auth's consent table. See
 * `OAuthClient` for why the mapping is partial.
 */
@Entity({ name: 'oauthConsent', synchronize: false })
export class OAuthConsent {
  @PrimaryColumn('text')
  id: string;

  @Column('text')
  clientId: string;

  @ManyToOne(() => OAuthClient)
  @JoinColumn({ name: 'clientId', referencedColumnName: 'clientId' })
  client: Relation<OAuthClient>;

  @Column('text', { nullable: true })
  userId: string | null;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;

  @Column('jsonb')
  scopes: string[];
}
