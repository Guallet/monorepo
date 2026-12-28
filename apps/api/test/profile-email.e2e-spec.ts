import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, type Repository } from 'typeorm';
import { User } from '../src/features/users/entities/user.entity';
import { UsersService } from '../src/features/users/users.service';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('Profile edits during an email change', () => {
  const id = randomUUID();
  let dataSource: DataSource;
  let users: Repository<User>;

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [User],
    }).initialize();
    users = dataSource.getRepository(User);
    await users.insert({ id, name: 'Before', email: `${id}@old.test` });
  });

  afterAll(async () => {
    await users.delete({ id });
    await dataSource.destroy();
  });

  it('keeps the email and verification state Better Auth has just saved', async () => {
    const module = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: users },
      ],
    })
      .useMocker(() => ({}))
      .compile();
    const service = module.get(UsersService);
    const findOne = users.findOne.bind(users);
    vi.spyOn(users, 'findOne').mockImplementationOnce(async (options) => {
      const user = await findOne(options);
      // Better Auth writes through its own connection, not through TypeORM.
      await dataSource.query(
        `UPDATE "users" SET "email" = $2, "email_verified" = true WHERE "id" = $1`,
        [id, `${id}@new.test`],
      );
      return user;
    });

    await service.updateUser({ user_id: id, dto: { name: 'After' } });

    expect(await users.findOneByOrFail({ id })).toMatchObject({
      name: 'After',
      email: `${id}@new.test`,
      email_verified: true,
    });
  });
});
