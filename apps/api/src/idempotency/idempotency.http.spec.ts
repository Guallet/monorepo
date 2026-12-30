import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import { AuthService } from '@thallesp/nestjs-better-auth';
import { readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { resolve } from 'node:path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { ApiAuthModule } from 'src/auth/api-auth.module';
import { PersonalTokenVerifier } from 'src/auth/personal-token.verifier';
import { AccountsController } from 'src/features/accounts/accounts.controller';
import { AccountsService } from 'src/features/accounts/accounts.service';
import { OpenbankingService } from 'src/features/openbanking/openbanking.service';
import { TransactionsService } from 'src/features/transactions/transactions.service';
import { IdempotencyModule } from './idempotency.module';
import { IdempotencyStore, type StoredResponse } from './idempotency.store';

const ACCOUNT = { id: 'account-1', name: 'Private name', balance: 1234 };

/**
 * A replayed response must only go to a token with the scopes of the first
 * request, and be filtered by them. The filter depends on the order of the global interceptors, which is the
 * order in which the modules are imported.
 */
describe('replayed responses', () => {
  let app: INestApplication<Server>;
  let stored: StoredResponse | undefined;
  let storedFingerprint: string;
  const create = vi.fn(async () => ACCOUNT);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ApiAuthModule, IdempotencyModule, ThrottlerModule.forRoot([])],
      controllers: [AccountsController],
      providers: [
        { provide: AccountsService, useValue: { create } },
        { provide: OpenbankingService, useValue: {} },
        { provide: TransactionsService, useValue: {} },
      ],
    })
      .useMocker((token) => {
        if (token === AuthService) {
          return { instance: { api: { getSession: async () => null } } };
        }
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
          keyId: 'key-1',
          userId: 'user-1',
          email: 'user@example.test',
          scopes: token.slice('gua_pat_'.length).split('+'),
        }),
      })
      .overrideProvider(IdempotencyStore)
      .useValue({
        claim: async (
          _userId: string,
          _caller: string,
          _key: string,
          fingerprint: string,
        ) => {
          if (!stored) {
            storedFingerprint = fingerprint;
            return { kind: 'claimed', held: {} };
          }
          return fingerprint === storedFingerprint
            ? { kind: 'replay', response: stored }
            : { kind: 'mismatch' };
        },
        complete: async (_held: unknown, response: StoredResponse) => {
          stored = response;
        },
      })
      .compile();
    app = module.createNestApplication<INestApplication<Server>>({
      logger: false,
    });
    await app.listen(0, '127.0.0.1');
  });

  afterAll(() => app?.close());

  const send = (scopes: string, status = 201) =>
    request(app.getHttpServer())
      .post('/accounts')
      .auth(`gua_pat_${scopes}`, { type: 'bearer' })
      .set('Idempotency-Key', 'key-1')
      .send({ name: 'Private name' })
      .expect(status);

  it('has its modules in the same order in AppModule', () => {
    // Importing AppModule would need a complete configuration.
    const imports = readFileSync(
      resolve(__dirname, '../app.module.ts'),
      'utf8',
    ).split('@Module(')[1];

    expect(imports).toMatch(/\bApiAuthModule,[\s\S]*\bIdempotencyModule,/);
  });

  it('replays only what the scopes of the first request allow', async () => {
    const first = await send('accounts:write');
    expect(first.body).toEqual({ id: 'account-1' });
    expect(first.headers['idempotent-replayed']).toBeUndefined();

    const replayed = await send('accounts:write');
    expect(replayed.body).toEqual({ id: 'account-1' });
    expect(replayed.headers['idempotent-replayed']).toBe('true');

    const refused = await send('accounts:read+accounts:write', 422);
    expect(JSON.stringify(refused.body)).not.toContain('Private name');
    expect(create).toHaveBeenCalledTimes(1);
  });
});
