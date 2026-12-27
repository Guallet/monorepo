import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * The columns that say who a token belongs to. Tokens are only ever deleted
 * here, never read. See `OAuthClient` for why the mappings are partial.
 */
@Entity({ name: 'oauthRefreshToken', synchronize: false })
export class OAuthRefreshToken {
  @PrimaryColumn('text')
  id: string;

  @Column('text')
  clientId: string;

  @Column('text')
  userId: string;
}

@Entity({ name: 'oauthAccessToken', synchronize: false })
export class OAuthAccessToken {
  @PrimaryColumn('text')
  id: string;

  @Column('text')
  clientId: string;

  @Column('text', { nullable: true })
  userId: string | null;
}
