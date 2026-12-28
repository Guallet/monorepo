import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { ClassificationLimits } from '../src/features/classification/classification-limits.service';
import { ClassificationState } from '../src/features/classification/entities/classification-state.entity';
import { DecisionConnection } from '../src/features/classification/entities/decision-connection.entity';
import { AuthAccount } from '../src/features/users/entities/auth-account.entity';
import { AuthSession } from '../src/features/users/entities/auth-session.entity';
import { User } from '../src/features/users/entities/user.entity';
import { UsersService } from '../src/features/users/users.service';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('User deletion on PostgreSQL', () => {
  let dataSource: DataSource;
  const userId = randomUUID();
  const otherUserId = randomUUID();

  const insertUser = async (id: string) => {
    const expiresAt = new Date(Date.now() + 60_000);
    const updatedAt = new Date();
    await dataSource
      .getRepository(User)
      .insert({ id, email: `${id}@example.test`, name: 'Test' });
    await dataSource.getRepository(AuthSession).insert(
      ['web', 'mobile'].map((device) => ({
        id: randomUUID(),
        token: `${device}-${id}`,
        userId: id,
        expiresAt,
        updatedAt,
      })),
    );
    await dataSource.getRepository(AuthAccount).insert(
      ['credential', 'google'].map((providerId) => ({
        id: randomUUID(),
        accountId: id,
        providerId,
        userId: id,
        updatedAt,
      })),
    );
    // A trigger adds the user's classification state.
    await dataSource.getRepository(DecisionConnection).insert({
      user_id: id,
      display_name: 'Test',
      base_url: 'https://example.test',
    });
  };

  /** Counts soft-deleted rows too: deletion must really remove them. */
  const records = async (id: string) => {
    const owned = { where: { user_id: id }, withDeleted: true };
    return {
      users: await dataSource
        .getRepository(User)
        .count({ where: { id }, withDeleted: true }),
      sessions: await dataSource
        .getRepository(AuthSession)
        .countBy({ userId: id }),
      authAccounts: await dataSource
        .getRepository(AuthAccount)
        .countBy({ userId: id }),
      connections: await dataSource
        .getRepository(DecisionConnection)
        .count(owned),
      states: await dataSource.getRepository(ClassificationState).count(owned),
    };
  };

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [
        AuthAccount,
        AuthSession,
        ClassificationState,
        DecisionConnection,
        User,
      ],
    }).initialize();
    await insertUser(userId);
    await insertUser(otherUserId);
  });

  afterAll(async () => {
    try {
      await dataSource.getRepository(User).delete([userId, otherUserId]);
    } finally {
      await dataSource.destroy();
    }
  });

  it('removes the records of that user only, even without Redis', async () => {
    const all = {
      users: 1,
      sessions: 2,
      authAccounts: 2,
      connections: 1,
      states: 1,
    };
    expect(await records(userId)).toEqual(all);
    const clear = vi.fn().mockRejectedValue(new Error('Redis is down'));
    const service = new UsersService(dataSource.getRepository(User), {
      clear,
    } as unknown as ClassificationLimits);

    await service.removeUser(userId);

    expect(await records(userId)).toEqual({
      users: 0,
      sessions: 0,
      authAccounts: 0,
      connections: 0,
      states: 0,
    });
    expect(await records(otherUserId)).toEqual(all);
    expect(clear).toHaveBeenCalledExactlyOnceWith({ userId });
  });
});
