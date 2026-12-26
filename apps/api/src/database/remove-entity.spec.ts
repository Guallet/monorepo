import type { Repository } from 'typeorm';
import { removeEntity } from './remove-entity';

describe('removeEntity', () => {
  it('keeps the id that TypeORM clears', async () => {
    const remove = vi.fn(async (entity: { id?: string }) => {
      entity.id = undefined;
      return entity;
    });
    const entity = { id: 'record-1', name: 'Deleted' };

    await expect(
      removeEntity({ remove } as unknown as Repository<typeof entity>, entity),
    ).resolves.toEqual({ id: 'record-1', name: 'Deleted' });
    expect(remove).toHaveBeenCalledWith(entity);
  });
});
