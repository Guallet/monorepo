import type { EntityManager } from 'typeorm';
import { User } from './entities/user.entity';

/**
 * Keeps the user from being deleted until the transaction ends.
 *
 * Call it before locking accounts when the transaction also writes rows of the
 * user: their foreign key can need this lock, and deleting the user locks the
 * user before the accounts, so the same order avoids a deadlock.
 */
export async function lockUser(
  manager: EntityManager,
  userId: string,
): Promise<void> {
  await manager.getRepository(User).findOne({
    select: { id: true },
    where: { id: userId },
    lock: { mode: 'for_key_share' },
  });
}
