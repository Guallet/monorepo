import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Server } from 'node:http';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AccountsController } from 'src/features/accounts/accounts.controller';
import { AccountsService } from 'src/features/accounts/accounts.service';
import { OpenbankingService } from 'src/features/openbanking/openbanking.service';
import { TransactionsController } from 'src/features/transactions/transactions.controller';
import { TransactionsService } from 'src/features/transactions/transactions.service';
import { ApiAuthModule } from './api-auth.module';
import { PersonalTokenVerifier } from './personal-token.verifier';

const ID = '00000000-0000-4000-8000-000000000001';

const TRANSACTION = {
  id: ID,
  accountId: ID,
  description: 'Private description',
  notes: 'Private notes',
  amount: -10,
  currency: 'GBP',
  date: new Date('2026-12-01T00:00:00Z'),
};
const ACCOUNT = { id: ID, name: 'Private name', balance: 1234 };
const NEW_ACCOUNT = {
  name: 'Savings',
  type: 'savings-account',
  currency: 'GBP',
};

/** Requests through the real guard and interceptor, with stubbed services. */
describe('writes with tokens', () => {
  const transactions = {
    create: vi.fn(async () => TRANSACTION),
    updateUserTransaction: vi.fn(async () => TRANSACTION),
    deleteUserTransaction: vi.fn(async () => TRANSACTION),
  };
  const accounts = {
    create: vi.fn(async () => ACCOUNT),
    update: vi.fn(async () => ACCOUNT),
  };
  const getSession = vi.fn();
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ApiAuthModule, ThrottlerModule.forRoot([])],
      controllers: [TransactionsController, AccountsController],
      providers: [
        { provide: TransactionsService, useValue: transactions },
        { provide: AccountsService, useValue: accounts },
        { provide: OpenbankingService, useValue: {} },
      ],
    })
      .useMocker((token) => {
        if (token === AuthService) return { instance: { api: { getSession } } };
        if (token === ConfigService) return { get: () => undefined };
        if (token === DataSource) {
          return {
            options: { type: 'postgres' },
            entityMetadatas: [],
            getRepository: () => ({}),
          };
        }
        return undefined;
      })
      .overrideProvider(PersonalTokenVerifier)
      .useValue({
        // The scopes are in the token itself: gua_pat_<scope>+<scope>.
        verify: async (token: string) => ({
          status: 'valid',
          keyId: token,
          userId: 'user-1',
          email: 'user@example.test',
          scopes: token.slice('gua_pat_'.length).split('+'),
        }),
      })
      .compile();
    app = module.createNestApplication<INestApplication<Server>>({
      logger: false,
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    getSession.mockResolvedValue(null);
  });

  const send = (
    method: 'post' | 'patch' | 'delete',
    path: string,
    scopes: string | null,
    body: object = {},
  ) => {
    const call = request(app.getHttpServer())[method](path).send(body);
    return scopes ? call.auth(`gua_pat_${scopes}`, { type: 'bearer' }) : call;
  };

  describe.each(['patch', 'delete'] as const)('%s /transactions', (method) => {
    it('returns only the id to a write-only token', async () => {
      const response = await send(
        method,
        `/transactions/${ID}`,
        'transactions:write',
      ).expect(200);
      expect(response.body).toEqual({ id: ID });
    });

    it('returns the record to a token that may also read', async () => {
      const response = await send(
        method,
        `/transactions/${ID}`,
        'transactions:read+transactions:write',
      ).expect(200);
      expect(response.body).toMatchObject({
        id: ID,
        description: 'Private description',
      });
    });

    it('returns the record to a session', async () => {
      getSession.mockResolvedValue({
        user: { id: 'user-1', email: 'user@example.test' },
      });
      const response = await send(method, `/transactions/${ID}`, null).expect(
        200,
      );
      expect(response.body).toMatchObject({
        id: ID,
        description: 'Private description',
      });
    });
  });

  describe.each([
    ['post', '/accounts', 201, accounts.create],
    ['patch', `/accounts/${ID}`, 200, accounts.update],
  ] as const)('%s %s with a balance transaction', (method, path, ok, save) => {
    const body = { ...NEW_ACCOUNT, create_balance_transaction: true };

    it('refuses a token without transactions:write, before saving', async () => {
      const response = await send(method, path, 'accounts:write', body).expect(
        403,
      );
      expect(JSON.stringify(response.body)).toContain('transactions:write');
      expect(response.headers['www-authenticate']).toBe(
        'Bearer error="insufficient_scope", scope="transactions:write"',
      );
      expect(save).not.toHaveBeenCalled();
    });

    it('accepts a token with both write scopes', async () => {
      await send(
        method,
        path,
        'accounts:write+transactions:write',
        body,
      ).expect(ok);
      expect(save).toHaveBeenCalledTimes(1);
    });

    it('needs only accounts:write without the option', async () => {
      const response = await send(
        method,
        path,
        'accounts:write',
        NEW_ACCOUNT,
      ).expect(ok);
      expect(response.body).toEqual({ id: ID });
    });
  });
});
