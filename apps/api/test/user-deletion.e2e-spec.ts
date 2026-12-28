import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import type { ClassificationLimits } from '../src/features/classification/classification-limits.service';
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
    await dataSource.query(
      `INSERT INTO "decision_connections" ("user_id", "display_name", "base_url")
       VALUES ($1, 'Test', 'https://example.test')`,
      [id],
    );
  };

  const count = async (table: string, column: string, id: string) => {
    const [row] = await dataSource.query(
      `SELECT count(*)::int AS count FROM "${table}" WHERE "${column}" = $1`,
      [id],
    );
    return row.count as number;
  };
  const records = async (id: string) => ({
    users: await count('users', 'id', id),
    sessions: await count('session', 'userId', id),
    authAccounts: await count('auth_accounts', 'userId', id),
    connections: await count('decision_connections', 'user_id', id),
    states: await count('classification_state', 'user_id', id),
  });

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [AuthAccount, AuthSession, User],
    }).initialize();
    await insertUser(userId);
    await insertUser(otherUserId);
  });

  afterAll(async () => {
    await dataSource.getRepository(User).delete([userId, otherUserId]);
    await dataSource.destroy();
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
