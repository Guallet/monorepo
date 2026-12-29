import { EntityManager } from 'typeorm';

/**
 * Serializes, until the surrounding transaction ends, every write that
 * creates, moves or deletes a user's categories or points a rule or budget at
 * one. A reference check can then never miss a concurrent delete.
 */
export async function lockUserCategories(
  manager: EntityManager,
  userId: string,
): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
    `categories:${userId}`,
  ]);
}
