import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * One idempotency key of one caller. The schema is written by hand in the
 * migration, because entities outside `features/` are not part of generated
 * migrations.
 */
@Entity({ name: 'api_idempotency_keys', synchronize: false })
export class IdempotencyKey {
  /** An OAuth app for one user, or a personal token. */
  @PrimaryColumn('text')
  caller: string;

  @PrimaryColumn('text')
  key: string;

  @Column('text', { name: 'user_id' })
  userId: string;

  /** Hash of the request the key was first used for. */
  @Column('text')
  fingerprint: string;

  @Column('text')
  status: 'in_progress' | 'completed';

  /** Changes when another request takes the key over. */
  @Column('uuid', { name: 'claim_id' })
  claimId: string;

  @Column('integer', { name: 'response_status', nullable: true })
  responseStatus: number | null;

  /** JSON, or null for an empty body. */
  @Column('text', { name: 'response_body', nullable: true })
  responseBody: string | null;

  @Column('timestamptz', { name: 'created_at' })
  createdAt: Date;
}
