import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { defer, lastValueFrom } from 'rxjs';
import { DataSource } from 'typeorm';
import { UserPrincipal } from '../src/auth/user-principal';
import { AccountsService } from '../src/features/accounts/accounts.service';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { AccountType } from '../src/features/accounts/entities/accountType.model';
import { Budget } from '../src/features/budgets/entities/budget.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { Institution } from '../src/features/institutions/entities/institution.entity';
import type { InstitutionsService } from '../src/features/institutions/institutions.service';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { User } from '../src/features/users/entities/user.entity';
import { IdempotencyKey } from '../src/idempotency/entities/idempotency-key.entity';
import { IdempotencyInterceptor } from '../src/idempotency/idempotency.interceptor';
import { IdempotencyStore } from '../src/idempotency/idempotency.store';

const HOUR_MS = 60 * 60_000;

/**
 * Idempotency keys and the writes they protect. Needs a migrated database
 * (`DATABASE_*` variables).
 */
describe('Idempotency keys on PostgreSQL', () => {
  let dataSource: DataSource;
  let store: IdempotencyStore;
  let userId: string;
  let caller: string;

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [
        Account,
        Property,
        PropertyValuation,
        Budget,
        Category,
        IdempotencyKey,
        Institution,
        Transaction,
        User,
      ],
    }).initialize();
    store = new IdempotencyStore(dataSource.getRepository(IdempotencyKey));
  });

  afterAll(() => dataSource.destroy());

  beforeEach(async () => {
    userId = randomUUID();
    caller = `pat:${userId}`;
    await dataSource.query(
      `INSERT INTO "users" ("id", "email", "name") VALUES ($1, $2, 'Test')`,
      [userId, `${userId}@example.test`],
    );
  });

  afterEach(async () => {
    const accounts = dataSource.getRepository(Account);
    for (const { id } of await accounts.findBy({ user_id: userId })) {
      await dataSource.getRepository(Transaction).delete({ accountId: id });
      await accounts.delete({ id });
    }
    await dataSource.query(`DELETE FROM "users" WHERE "id" = $1`, [userId]);
  });

  const claim = (fingerprint = 'fp') =>
    store.claim(userId, caller, 'k', fingerprint);
  const claimHeld = async () => {
    const result = await claim();
    if (result.kind !== 'claimed') throw new Error(result.kind);
    return result.held;
  };
  const age = (ms: number) =>
    dataSource
      .getRepository(IdempotencyKey)
      .update({ caller }, { createdAt: new Date(Date.now() - ms) });

  it('gives a key to one of several concurrent requests', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => claim()));

    const count = (kind: string) =>
      results.filter((result) => result.kind === kind).length;
    expect([count('claimed'), count('in_progress')]).toEqual([1, 4]);
  });

  it('replays a completed response and refuses another request', async () => {
    await store.complete(await claimHeld(), { status: 201, body: { id: 'a' } });

    await expect(claim()).resolves.toEqual({
      kind: 'replay',
      response: { status: 201, body: { id: 'a' } },
    });
    await expect(claim('other')).resolves.toEqual({ kind: 'mismatch' });
  });

  it('frees a released key, but never a completed one', async () => {
    await store.release(await claimHeld());
    const held = await claimHeld();
    await store.complete(held, { status: 204, body: undefined });
    await store.release(held);

    await expect(claim()).resolves.toMatchObject({ kind: 'replay' });
  });

  it('ignores a request whose stale key was taken over', async () => {
    const first = await claimHeld();
    await age(6 * 60_000);
    const second = await claimHeld();
    expect(second.claimId).not.toBe(first.claimId);

    await store.complete(first, { status: 201, body: { id: 'first' } });
    await store.release(first);
    await expect(claim()).resolves.toMatchObject({ kind: 'in_progress' });
  });

  it('deletes keys after 24 hours only', async () => {
    const keys = dataSource.getRepository(IdempotencyKey);
    await claimHeld();
    await age(23 * HOUR_MS);
    await store.deleteExpired();
    await expect(keys.countBy({ caller })).resolves.toBe(1);

    await age(25 * HOUR_MS);
    await store.deleteExpired();
    await expect(keys.countBy({ caller })).resolves.toBe(0);
  });

  it('creates one account and one transaction when the first try fails halfway', async () => {
    const accounts = new AccountsService(
      dataSource.getRepository(Account),
      {} as InstitutionsService,
    );
    const interceptor = new IdempotencyInterceptor(store, new Reflector());
    const request = {
      method: 'POST',
      originalUrl: '/accounts',
      body: { name: 'Savings' },
      principal: new UserPrincipal(userId, 'u@example.test', [], {
        type: 'pat',
        keyId: userId,
        scopes: ['accounts:write', 'transactions:write'],
      }),
      header: () => 'key-1',
    };
    const context = {
      getType: () => 'http',
      getHandler: () => () => undefined,
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => ({ setHeader: () => undefined }),
      }),
    } as unknown as ExecutionContext;
    const next: CallHandler = {
      handle: () =>
        defer(() =>
          accounts.create({
            user_id: userId,
            dto: {
              name: 'Savings',
              type: AccountType.SAVINGS,
              currency: 'GBP',
              initial_balance: 100,
              create_balance_transaction: true,
            },
          }),
        ),
    };
    const send = () => lastValueFrom(interceptor.intercept(context, next));

    // Fails the second save, once.
    let failures = 1;
    dataSource.subscribers.push({
      listenTo: () => Transaction,
      beforeInsert: () => {
        if (failures > 0) {
          failures -= 1;
          throw new Error('connection lost');
        }
      },
    });
    onTestFinished(() => void dataSource.subscribers.pop());

    await expect(send()).rejects.toThrow('connection lost');
    const created = await send();
    const replayed = await send();

    expect(replayed).toMatchObject({ id: (created as Account).id });
    await expect(
      dataSource.getRepository(Account).countBy({ user_id: userId }),
    ).resolves.toBe(1);
    await expect(
      dataSource
        .getRepository(Transaction)
        .countBy({ account: { user_id: userId } }),
    ).resolves.toBe(1);
  });
});
