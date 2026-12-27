import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Which protected resources a client may get tokens for. See `OAuthClient`
 * for why the mapping is partial.
 */
@Entity({ name: 'oauthClientResource', synchronize: false })
export class OAuthClientResource {
  @PrimaryColumn('text')
  id: string;

  @Column('text')
  clientId: string;

  /** The resource's identifier (its URL). */
  @Column('text')
  resourceId: string;
}
