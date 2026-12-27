import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * When an OAuth app last used a user's access. The table references Better
 * Auth's client table, which the migration CLI does not know, so its schema is
 * written by hand in the migration and never synchronised from here.
 */
@Entity({ name: 'oauth_app_usage', synchronize: false })
export class OAuthAppUsage {
  @PrimaryColumn('text', { name: 'user_id' })
  userId: string;

  @PrimaryColumn('text', { name: 'client_id' })
  clientId: string;

  @Column('timestamptz', { name: 'last_used_at' })
  lastUsedAt: Date;
}
