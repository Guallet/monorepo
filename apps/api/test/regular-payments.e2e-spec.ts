import { randomUUID } from 'node:crypto';
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AccountType } from '../src/features/accounts/entities/accountType.model';
import { Account } from '../src/features/accounts/entities/account.entity';
import type { RegularPaymentDto } from '../src/features/regular-payments/dto/regular-payment.dto';
import { createTestApp, signUp, type TestApp } from './test-app';

/** Needs Redis and a migrated database (`DATABASE_*` variables). */
describe('Regular payments on PostgreSQL', () => {
  let app: TestApp;
  let user: Awaited<ReturnType<typeof signUp>>;
  let other: Awaited<ReturnType<typeof signUp>>;

  const send = (
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    body?: object,
  ) =>
    request(app.getHttpServer())
      [method](path)
      .set('Cookie', user.cookie)
      .send(body);
  const createAccount = async (owner = user) => {
    const { id } = await app.get(DataSource).getRepository(Account).save({
      user_id: owner.id,
      name: 'Current',
      type: AccountType.CURRENT_ACCOUNT,
      currency: 'GBP',
      balance: 0,
    });
    return id;
  };
  const payment = {
    name: 'Netflix',
    amount: 10.99,
    currency: 'GBP',
    cadence: 'monthly',
    type: 'subscription',
  };
  const create = async (body: object = {}) => {
    const response = await send('post', '/regular-payments', {
      ...payment,
      ...body,
    }).expect(201);
    return response.body as RegularPaymentDto;
  };
  const linkedAccount = async (id: string) => {
    const response = await send('get', `/regular-payments/${id}`).expect(200);
    return (response.body as RegularPaymentDto).accountId;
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
    user = await signUp(app);
    other = await signUp(app);
  });

  afterAll(async () => {
    await user?.remove();
    await other?.remove();
    await app?.close();
  });

  it('links an account, keeps it on other changes, and removes it', async () => {
    const [first, second] = [await createAccount(), await createAccount()];
    const { id, accountId } = await create({ accountId: first });
    expect(accountId).toBe(first);

    await send('patch', `/regular-payments/${id}`, { name: 'HD' }).expect(200);
    expect(await linkedAccount(id)).toBe(first);

    await send('patch', `/regular-payments/${id}`, {
      accountId: second,
    }).expect(200);
    expect(await linkedAccount(id)).toBe(second);

    await send('patch', `/regular-payments/${id}`, {
      accountId: null,
    }).expect(200);
    expect(await linkedAccount(id)).toBeUndefined();
  });

  it('refuses accounts that are missing or belong to someone else', async () => {
    const { id } = await create();
    for (const accountId of [randomUUID(), await createAccount(other)]) {
      await send('post', '/regular-payments', {
        ...payment,
        accountId,
      }).expect(400);
      await send('patch', `/regular-payments/${id}`, { accountId }).expect(400);
    }
    expect(await linkedAccount(id)).toBeUndefined();
  });

  it('keeps the payment when its account is deleted', async () => {
    const accountId = await createAccount();
    const { id } = await create({ accountId });

    await send('delete', `/accounts/${accountId}`).expect(200);

    expect(await linkedAccount(id)).toBeUndefined();
  });
});
