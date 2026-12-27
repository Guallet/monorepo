import type { Repository } from 'typeorm';

/**
 * Deletes an entity and returns it with its id. TypeORM's `remove` clears the
 * id, which callers need to say which record was deleted.
 */
export async function removeEntity<T extends { id: string }>(
  repository: Repository<T>,
  entity: T,
): Promise<T> {
  const { id } = entity;
  await repository.remove(entity);
  entity.id = id;
  return entity;
}
