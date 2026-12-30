import { randomUUID } from 'node:crypto';
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { PostgresQueryRunner } from 'typeorm/driver/postgres/PostgresQueryRunner';
import { AddProperties1798622142670 } from '../src/database/migrations/1798622142670-AddProperties';
import { AccountType } from '../src/features/accounts/entities/accountType.model';
import { Account } from '../src/features/accounts/entities/account.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertiesService } from '../src/features/properties/properties.service';
import { UsersService } from '../src/features/users/users.service';
import type { PropertyDto } from '../src/features/properties/dto/property.dto';
import { createTestApp, signUp, type TestApp } from './test-app';

const gbp = (amount: number) => ({ amount, currency: 'GBP' });

/** Needs Redis and a migrated database (`DATABASE_*` variables). */
describe('Properties on PostgreSQL', () => {
  let app: TestApp;
  let dataSource: DataSource;
  let user: Awaited<ReturnType<typeof signUp>>;
  let other: Awaited<ReturnType<typeof signUp>>;

  const send = (
    method: 'get' | 'post' | 'patch' | 'put' | 'delete',
    path: string,
    body?: object,
    as = user,
  ) =>
    request(app.getHttpServer())
      [method](path)
      .set('Cookie', as.cookie)
      .send(body);
  const create = async (body: object = {}) => {
    const response = await send('post', '/properties', {
      name: 'Home',
      purchasePrice: gbp(200000),
      ...body,
    }).expect(201);
    return response.body as PropertyDto;
  };
  const createAccount = async ({
    owner = user,
    type = AccountType.MORTGAGE,
    currency = 'GBP',
    balance = -150000,
    properties = null as object | null,
  } = {}) => {
    const { id } = await dataSource.getRepository(Account).save({
      user_id: owner.id,
      name: 'Mortgage',
      type,
      currency,
      balance,
      properties: properties as Account['properties'],
    });
    return id;
  };

  beforeAll(async () => {
    app = await createTestApp((testApp) =>
      testApp.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
        }),
      ),
    );
    dataSource = app.get(DataSource);
    user = await signUp(app);
    other = await signUp(app);
  });

  afterAll(async () => {
    await user?.remove();
    await other?.remove();
    await app?.close();
  });

  it('creates a property with its value, debt and equity', async () => {
    const mortgages = [
      await createAccount({ balance: -100000.1 }),
      await createAccount({ balance: -20000.2 }),
    ];

    const property = await create({
      address: '1 Test Street',
      purchaseDate: '2020-01-31',
      purchaseCosts: { amount: 1500.5, currency: 'gbp' },
      valuation: { date: '2025-06-01', value: gbp(250000) },
      mortgageIds: mortgages,
    });

    expect(property).toMatchObject({
      address: '1 Test Street',
      purchaseDate: '2020-01-31',
      purchasePrice: gbp(200000),
      purchaseCosts: gbp(1500.5),
      saleDate: null,
      salePrice: null,
      currentValue: gbp(250000),
      valuedOn: '2025-06-01',
      mortgageDebt: gbp(120000.3),
      equity: gbp(129999.7),
      gain: gbp(48499.5),
    });
    expect(new Set(property.mortgageIds)).toEqual(new Set(mortgages));
    const response = await send('get', `/properties/${property.id}`);
    const { mortgageIds, ...rest } = response.body as PropertyDto;
    expect({ ...rest, mortgageIds: property.mortgageIds }).toEqual(property);
    expect(new Set(mortgageIds)).toEqual(new Set(mortgages));
  });

  it.each([
    ['no value at all', { purchasePrice: null }],
    ['an unknown currency', { purchasePrice: { amount: 1, currency: 'ZZZ' } }],
    ['too many decimals', { purchasePrice: { amount: 1.5, currency: 'JPY' } }],
    ['too large a price', { purchasePrice: gbp(1e308) }],
    ['a price as an array', { purchasePrice: [gbp(1)] }],
    ['costs as an array', { purchaseCosts: [gbp(1)] }],
    ['a valuation as an array', { valuation: [] }],
    [
      'the value of a valuation as an array',
      { valuation: { date: '2025-01-01', value: [gbp(1)] } },
    ],
    ['a negative price', { purchasePrice: gbp(-1) }],
    ['a price without a currency', { purchasePrice: { amount: 1 } }],
    ['two currencies', { purchaseCosts: { amount: 1, currency: 'EUR' } }],
    ['a purchase in the future', { purchaseDate: '2999-01-01' }],
    ['a day that does not exist', { purchaseDate: '2023-02-30' }],
    [
      'costs without a price',
      {
        purchasePrice: null,
        purchaseCosts: gbp(1),
        valuation: { date: '2025-01-01', value: gbp(1) },
      },
    ],
    ['null mortgages', { mortgageIds: null }],
  ])('refuses %s', async (_name, body) => {
    await send('post', '/properties', {
      name: 'Home',
      purchasePrice: gbp(200000),
      ...body,
    }).expect(400);
  });

  it('saves nothing when a rule is broken', async () => {
    const before = (await send('get', '/properties')).body as PropertyDto[];

    await send('post', '/properties', {
      name: 'Broken',
      purchasePrice: gbp(1),
      valuation: { date: '2025-01-01', value: { amount: 1, currency: 'EUR' } },
    }).expect(400);

    const { body } = await send('get', '/properties');
    expect(body).toEqual(before);
  });

  it('adds, replaces and deletes the valuation of a day', async () => {
    const { id } = await create();
    const path = `/properties/${id}/valuations`;

    await send('put', `${path}/2025-01-01`, { value: gbp(210000) }).expect(200);
    await send('put', `${path}/2026-01-01`, { value: gbp(220000) }).expect(200);
    const { body } = await send('put', `${path}/2026-01-01`, {
      value: gbp(230000),
    }).expect(200);
    expect(body).toMatchObject({
      currentValue: gbp(230000),
      valuations: [
        { date: '2025-01-01', value: gbp(210000) },
        { date: '2026-01-01', value: gbp(230000) },
      ],
    });

    const removed = await send('delete', `${path}/2026-01-01`).expect(200);
    expect(removed.body).toMatchObject({ currentValue: gbp(210000) });
    await send('delete', `${path}/2026-01-01`).expect(404);
    await send('put', `${path}/2999-01-01`, { value: gbp(1) }).expect(400);
    await send('put', `${path}/2025-02-30`, { value: gbp(1) }).expect(400);
    await send('put', `${path}/2025-02-01`, {}).expect(400);
  });

  it('keeps the last valuation of a property without a price', async () => {
    const { id } = await create({
      purchasePrice: null,
      valuation: { date: '2025-01-01', value: gbp(1) },
    });

    await send('delete', `/properties/${id}/valuations/2025-01-01`).expect(400);
  });

  it('keeps what an update leaves out and clears nulls', async () => {
    const mortgage = await createAccount();
    const { id } = await create({
      address: 'Old',
      notes: 'Keep',
      mortgageIds: [mortgage],
    });

    const { body } = await send('patch', `/properties/${id}`, {
      name: 'New name',
      address: null,
    }).expect(200);

    expect(body).toMatchObject({
      name: 'New name',
      address: null,
      notes: 'Keep',
      purchasePrice: gbp(200000),
      mortgageIds: [mortgage],
    });
    await send('patch', `/properties/${id}`, { name: null }).expect(400);
  });

  it('marks a property as sold and undoes it', async () => {
    const { id } = await create({ purchaseDate: '2020-01-01' });
    const path = `/properties/${id}`;

    await send('patch', path, { saleDate: '2025-01-01' }).expect(400);
    await send('patch', path, {
      saleDate: '2019-01-01',
      salePrice: gbp(300000),
    }).expect(400);
    const sold = await send('patch', path, {
      saleDate: '2025-01-01',
      salePrice: gbp(300000),
    }).expect(200);
    expect(sold.body).toMatchObject({
      saleDate: '2025-01-01',
      equity: null,
      gain: gbp(100000),
    });

    const undone = await send('patch', path, {
      saleDate: null,
      salePrice: null,
    }).expect(200);
    expect(undone.body).toMatchObject({ saleDate: null, gain: gbp(0) });
  });

  it('takes ids in upper case', async () => {
    const mortgage = await createAccount();
    const { id } = await create({ mortgageIds: [mortgage] });
    const path = `/properties/${id.toUpperCase()}`;

    const { body } = await send('patch', path, {
      name: 'Renamed',
      mortgageIds: [mortgage, mortgage.toUpperCase()],
    }).expect(200);
    expect(body).toMatchObject({
      id,
      name: 'Renamed',
      mortgageIds: [mortgage],
    });

    const valued = await send('put', `${path}/valuations/2025-01-01`, {
      value: gbp(210000),
    }).expect(200);
    expect(valued.body).toMatchObject({ id, currentValue: gbp(210000) });
    await send('delete', `${path}/valuations/2025-01-01`).expect(200);
  });

  it('links a mortgage to one property only, and unlinks it', async () => {
    const mortgage = await createAccount();
    const first = await create({ mortgageIds: [mortgage] });
    const second = await create();
    const link = { mortgageIds: [mortgage] };

    await send('patch', `/properties/${second.id}`, link).expect(409);
    const { body } = await send('patch', `/properties/${first.id}`, {
      mortgageIds: [],
    }).expect(200);
    expect(body).toMatchObject({ mortgageIds: [], equity: gbp(200000) });
    await send('patch', `/properties/${second.id}`, link).expect(200);
  });

  it('refuses accounts that are not the right mortgage', async () => {
    const { id } = await create();
    const path = `/properties/${id}`;
    const link = async (account: Promise<string>, status: number) =>
      send('patch', path, { mortgageIds: [await account] }).expect(status);

    await link(createAccount({ owner: other }), 404);
    await link(createAccount({ type: AccountType.LOAN }), 400);
    await link(createAccount({ currency: 'EUR' }), 400);
  });

  it('keeps the type and currency of a linked mortgage', async () => {
    const mortgage = await createAccount();
    await create({ mortgageIds: [mortgage] });
    // The apps sent the property value until it had its own place.
    const properties = { interestRate: 4, propertyValue: 350000 };
    const account = {
      name: 'Renamed',
      type: 'mortgage',
      currency: 'GBP',
      properties,
    };
    const path = `/accounts/${mortgage}`;

    const saved = await send('patch', path, account).expect(200);
    expect(saved.body.properties).toEqual({ interestRate: 4 });
    await send('patch', path, { ...account, currency: 'EUR' }).expect(409);
    await send('patch', path, {
      ...account,
      type: 'loan',
      properties: null,
    }).expect(409);
  });

  it('can still be changed after a sync changes the currency of a mortgage', async () => {
    const mortgage = await createAccount();
    const { id } = await create({ mortgageIds: [mortgage] });
    const path = `/properties/${id}`;
    await dataSource
      .getRepository(Account)
      .update({ id: mortgage }, { currency: 'EUR' });

    const renamed = await send('patch', path, { name: 'Renamed' }).expect(200);
    expect(renamed.body).toMatchObject({ mortgageDebt: null, equity: null });
    await send('put', `${path}/valuations/2025-01-01`, {
      value: gbp(210000),
    }).expect(200);
    await send('patch', path, {
      saleDate: '2025-02-01',
      salePrice: gbp(220000),
    }).expect(200);

    // Other mortgages still have to match.
    const another = await createAccount({ currency: 'EUR' });
    await send('patch', path, { mortgageIds: [mortgage, another] }).expect(400);
    await send('patch', path, { mortgageIds: [] }).expect(200);
    await send('patch', path, { mortgageIds: [mortgage] }).expect(400);
  });

  it('refuses a new currency while a mortgage has the old one', async () => {
    const mortgage = await createAccount();
    const { id } = await create({ mortgageIds: [mortgage] });
    const purchasePrice = { amount: 1, currency: 'EUR' };

    const path = `/properties/${id}`;
    await send('patch', path, { purchasePrice }).expect(400);
    await send('patch', path, { purchasePrice, mortgageIds: [] }).expect(200);
  });

  it('keeps the mortgage when its property is deleted, and the reverse', async () => {
    const mortgage = await createAccount();
    const { id } = await create({ mortgageIds: [mortgage] });

    const { body } = await send('delete', `/properties/${id}`).expect(200);
    expect(body).toMatchObject({ id, mortgageIds: [mortgage] });
    await send('get', `/properties/${id}`).expect(404);
    await send('get', `/accounts/${mortgage}`).expect(200);

    const next = await create({ mortgageIds: [mortgage] });
    await send('delete', `/accounts/${mortgage}`).expect(200);
    const left = await send('get', `/properties/${next.id}`).expect(200);
    expect(left.body).toMatchObject({ mortgageIds: [] });
  });

  it("leaves out another user's account that is linked by mistake", async () => {
    const mortgage = await createAccount({ balance: -100000 });
    const { id } = await create({ mortgageIds: [mortgage] });
    const foreign = await createAccount({ owner: other, balance: -50000 });
    await dataSource
      .getRepository(Account)
      .update({ id: foreign }, { propertyId: id });

    const expected = {
      mortgageIds: [mortgage],
      mortgageDebt: gbp(100000),
      equity: gbp(100000),
    };
    const one = await send('get', `/properties/${id}`).expect(200);
    expect(one.body).toMatchObject(expected);
    const list = await send('get', '/properties').expect(200);
    const listed = (list.body as PropertyDto[]).find((item) => item.id === id);
    expect(listed).toMatchObject(expected);
    const changed = await send('patch', `/properties/${id}`, {
      name: 'Renamed',
    }).expect(200);
    expect(changed.body).toMatchObject(expected);
  });

  it("never shows or changes another user's property", async () => {
    const { id } = await create();
    const path = `/properties/${id}`;

    const list = await send('get', '/properties', undefined, other);
    expect(list.body).toEqual([]);
    await send('get', path, undefined, other).expect(404);
    await send('patch', path, { name: 'Mine' }, other).expect(404);
    await send('delete', path, undefined, other).expect(404);
    await send(
      'put',
      `${path}/valuations/2025-01-01`,
      { value: gbp(1) },
      other,
    ).expect(404);
  });

  it('turns the property value of a mortgage into a property', async () => {
    const migration = new AddProperties1798622142670();
    const withValue = await createAccount({
      properties: { propertyValue: 350000.5, interestRate: 4 },
    });
    const synced = await createAccount({
      properties: { propertyValue: 200000, interestRate: 3 },
    });
    // Another loan on the first home, or on one worth the same.
    const sameValue = await createAccount({
      properties: { propertyValue: 350000.5 },
    });
    const otherCurrency = await createAccount({
      currency: 'EUR',
      properties: { propertyValue: 350000.5 },
    });
    const otherOwner = await createAccount({
      owner: other,
      properties: { propertyValue: 350000.5 },
    });
    const spanish = await createAccount({
      owner: other,
      properties: { propertyValue: 350000.5 },
    });
    const withoutValue = await createAccount({
      properties: { propertyValue: null, interestRate: 5 },
    });
    const invalid = await createAccount({
      properties: { propertyValue: 'lots' },
    });
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.startTransaction();
    const accounts = (): Promise<{ id: string; properties: object }[]> =>
      queryRunner.query(
        `SELECT "id", "properties" FROM "accounts" WHERE "user_id" = $1`,
        [user.id],
      );
    const stored = async (id: string) =>
      (await accounts()).find((account) => account.id === id)?.properties;
    try {
      await migration.down(queryRunner);
      await queryRunner.query(
        `UPDATE "users" SET "language" = 'es' WHERE "id" = $1`,
        [other.id],
      );
      await migration.up(queryRunner);

      const rows = await queryRunner.query(
        `SELECT "account"."id", "property"."name", "property"."notes",
                "valuation"."amount",
                "valuation"."currency",
                "valuation"."date" = CURRENT_DATE AS "today"
         FROM "accounts" "account"
         JOIN "properties" "property" ON "property"."id" = "account"."propertyId"
         JOIN "property_valuations" "valuation"
           ON "valuation"."propertyId" = "property"."id"
         WHERE "account"."id" = ANY($1)`,
        [[synced, withoutValue, invalid]],
      );
      expect(rows).toEqual([
        {
          id: synced,
          name: 'Mortgage',
          notes: null,
          amount: '200000',
          currency: 'GBP',
          today: true,
        },
      ]);
      // None are merged: the ones that could be one home ask to be checked.
      const homes: { id: string; propertyId: string; amount: string }[] =
        await queryRunner.query(
          `SELECT "account"."id", "account"."propertyId", "property"."notes",
                  "valuation"."amount"
           FROM "accounts" "account"
           JOIN "properties" "property" ON "property"."id" = "account"."propertyId"
           JOIN "property_valuations" "valuation"
             ON "valuation"."propertyId" = "property"."id"
           WHERE "account"."id" = ANY($1)`,
          [[withValue, sameValue, otherCurrency, otherOwner, spanish]],
        );
      expect(new Set(homes.map(({ propertyId }) => propertyId)).size).toBe(5);
      const homeOf = (id: string) => homes.find((home) => home.id === id);
      const toCheck = {
        amount: '350000.5',
        notes: expect.stringContaining('Check this property'),
      };
      expect(homeOf(withValue)).toMatchObject(toCheck);
      expect(homeOf(sameValue)).toMatchObject(toCheck);
      expect(homeOf(otherCurrency)).toMatchObject({ notes: null });
      expect(homeOf(otherOwner)).toMatchObject({
        notes: expect.stringContaining('Revisa esta propiedad'),
      });

      expect(await stored(withValue)).toEqual({ interestRate: 4 });
      expect(await stored(withoutValue)).toEqual({ interestRate: 5 });

      // A bank sync can change the currency of a linked mortgage.
      await queryRunner.query(
        `UPDATE "accounts" SET "currency" = 'EUR' WHERE "id" = $1`,
        [synced],
      );
      await migration.down(queryRunner);
      expect(await stored(withValue)).toEqual({
        propertyValue: 350000.5,
        interestRate: 4,
      });
      expect(await stored(sameValue)).toEqual({ propertyValue: 350000.5 });
      expect(await stored(synced)).toEqual({ interestRate: 3 });
    } finally {
      await queryRunner.rollbackTransaction();
      await queryRunner.release();
    }
  });

  it('locks properties before mortgages when an account is closed', async () => {
    const leaver = await signUp(app);
    const mortgage = await createAccount({ owner: leaver });
    const created = await send(
      'post',
      '/properties',
      { name: 'Home', purchasePrice: gbp(1), mortgageIds: [mortgage] },
      leaver,
    ).expect(201);
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.startTransaction();
    let removal: Promise<unknown> | undefined;
    try {
      const [{ pid }]: { pid: number }[] = await queryRunner.query(
        `SELECT pg_backend_pid() AS "pid"`,
      );
      // What a change to the property does: its row first, then the mortgage.
      await queryRunner.query(
        `SELECT 1 FROM "properties" WHERE "id" = $1 FOR UPDATE`,
        [created.body.id],
      );
      removal = app.get(UsersService).removeUser(leaver.id);
      await vi.waitFor(async () => {
        const waiting: unknown[] = await dataSource.query(
          `SELECT 1 FROM "pg_stat_activity"
           WHERE $1 = ANY(pg_blocking_pids("pid"))`,
          [pid],
        );
        expect(waiting).toHaveLength(1);
      });
      // Fails if the removal already holds the mortgage: that is the deadlock.
      await queryRunner.query(
        `SELECT 1 FROM "accounts" WHERE "id" = $1 FOR UPDATE NOWAIT`,
        [mortgage],
      );
    } finally {
      await queryRunner.rollbackTransaction();
      await queryRunner.release();
      await removal;
    }
    await expect(
      dataSource.getRepository(Property).countBy({ user_id: leaver.id }),
    ).resolves.toBe(0);
  });

  it('loads the valuations and mortgages of all properties without joining them', async () => {
    const owner = await signUp(app);
    try {
      for (let index = 0; index < 3; index++) {
        const mortgageIds = [
          await createAccount({ owner }),
          await createAccount({ owner }),
        ];
        const { body } = await send(
          'post',
          '/properties',
          { name: `Home ${index}`, purchasePrice: gbp(1), mortgageIds },
          owner,
        ).expect(201);
        await dataSource.getRepository(PropertyValuation).save(
          [1, 2, 3, 4].map((day) => ({
            propertyId: (body as PropertyDto).id,
            date: `2025-01-0${day}`,
            amount: 100 * index + day,
            currency: 'GBP',
          })),
        );
      }
      const query = vi.spyOn(PostgresQueryRunner.prototype, 'query');
      const properties = await app
        .get(PropertiesService)
        .findAllUserProperties(owner.id);
      const rows = query.mock.settledResults
        .filter((_, call) => query.mock.calls[call][0].startsWith('SELECT'))
        .map(({ value }) => (value as { records: unknown[] }).records.length);
      query.mockRestore();

      expect(rows).toEqual([3, 12, 6]);
      expect(
        properties.map(({ valuations, mortgages }) => [
          valuations.map(({ amount }) => Number(amount)),
          mortgages.length,
        ]),
      ).toEqual([
        [[1, 2, 3, 4], 2],
        [[101, 102, 103, 104], 2],
        [[201, 202, 203, 204], 2],
      ]);
    } finally {
      await owner.remove();
    }
  });

  it('ignores an id that does not exist', async () => {
    await send('get', `/properties/${randomUUID()}`).expect(404);
  });
});
