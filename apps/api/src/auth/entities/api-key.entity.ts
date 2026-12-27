import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * The public columns of Better Auth's `apikey` table, which holds personal
 * access tokens. The plugin owns the schema and creates and verifies keys. See
 * `OAuthClient` for why the mapping is partial.
 */
@Entity({ name: 'apikey', synchronize: false })
export class ApiKey {
  @PrimaryColumn('text')
  id: string;

  /** The hashed token. Never selected, only matched. */
  @Column('text', { select: false })
  key: string;

  /** The user who owns the token. */
  @Column('text')
  referenceId: string;

  @Column('text', { nullable: true })
  name: string | null;

  @Column('text', { nullable: true })
  start: string | null;

  /** JSON written by the plugin: `{"guallet": ["transactions:read"]}`. */
  @Column('text', { nullable: true })
  permissions: string | null;

  @Column('boolean', { nullable: true })
  enabled: boolean | null;

  @Column('timestamptz')
  createdAt: Date;

  @Column('timestamptz', { nullable: true })
  expiresAt: Date | null;

  @Column('timestamptz', { nullable: true })
  lastRequest: Date | null;
}
