import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { SavingGoalDto } from '../src/features/saving-goals/dto/saving-goal.dto';
import { SavingGoal } from '../src/features/saving-goals/entities/saving-goal.entity';
import { SavingGoalsService } from '../src/features/saving-goals/saving-goals.service';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('Saving goals on PostgreSQL', () => {
  let dataSource: DataSource;
  let service: SavingGoalsService;
  const userId = randomUUID();

  const create = (targetAmount: number) =>
    service.create({
      userId,
      request: {
        name: 'Holiday',
        targetAmount,
        targetDate: '2030-01-31',
        accounts: [randomUUID()],
      },
    });
  const read = async (id: string) =>
    SavingGoalDto.fromDomain(await service.findByIdForUser({ id, userId }));

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [SavingGoal],
    }).initialize();
    service = new SavingGoalsService(dataSource.getRepository(SavingGoal));
  });

  afterAll(async () => {
    await dataSource.getRepository(SavingGoal).delete({ userId });
    await dataSource.destroy();
  });

  it('stores a target with decimals', async () => {
    const { id } = await create(99.5);

    expect(await read(id)).toMatchObject({
      targetAmount: 99.5,
      remainingAmount: 99.5,
    });
  });

  it('saves a changed target and date, and keeps what was not sent', async () => {
    const { id } = await create(100);

    await service.update({
      savingGoalId: id,
      userId,
      request: { targetAmount: 250.75, targetDate: '2031-06-30' },
    });
    await service.update({
      savingGoalId: id,
      userId,
      request: { name: 'Trip' },
    });

    const goal = await read(id);
    expect(goal).toMatchObject({ name: 'Trip', targetAmount: 250.75 });
    expect(goal.targetDate?.getFullYear()).toBe(2031);
  });

  it('removes the date when it is sent as null', async () => {
    const { id } = await create(100);

    await service.update({
      savingGoalId: id,
      userId,
      request: { targetDate: null },
    });

    expect((await read(id)).targetDate).toBeNull();
  });
});
