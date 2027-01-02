import type { INestApplication } from '@nestjs/common';
import type { Server } from 'node:http';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { UserPrincipal } from 'src/auth/user-principal';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';
import { OpenbankingService } from '../openbanking/openbanking.service';
import { TransactionsService } from '../transactions/transactions.service';

describe('account HTTP query validation', () => {
  const accountId = '00000000-0000-4000-8000-000000000001';
  const accounts = { getUserAccount: vi.fn() };
  const transactions = {
    getAccountTransactions: vi.fn(),
    getAccountTransactionsSum: vi.fn(),
  };
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AccountsController],
      providers: [
        { provide: AccountsService, useValue: accounts },
        { provide: TransactionsService, useValue: transactions },
        { provide: OpenbankingService, useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>({
      logger: false,
    });
    app.use((req, _res, next) => {
      // Stands in for ApiAuthGuard, which sets the authenticated principal.
      req.principal = new UserPrincipal('owner', 'owner@example.test');
      next();
    });
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    accounts.getUserAccount.mockResolvedValue({ id: accountId, balance: 100 });
    transactions.getAccountTransactions.mockResolvedValue([]);
    transactions.getAccountTransactionsSum.mockResolvedValue(0);
  });

  it('passes parsed dates to the service', async () => {
    await request(app.getHttpServer())
      .get(`/accounts/${accountId}/charts`)
      .query({ startDate: '2026-10-01', endDate: '2026-10-31' })
      .expect(200);
    expect(accounts.getUserAccount).toHaveBeenCalledWith('owner', accountId);
    expect(transactions.getAccountTransactions).toHaveBeenCalledWith({
      accountId,
      startDate: new Date('2026-10-01'),
      endDate: new Date('2026-10-31'),
    });
  });
  it('provides defaults when date queries are absent', async () => {
    await request(app.getHttpServer())
      .get(`/accounts/${accountId}/charts`)
      .expect(200);
    expect(transactions.getAccountTransactions).toHaveBeenCalledWith({
      accountId,
      startDate: expect.any(Date),
      endDate: expect.any(Date),
    });
  });
  it.each([
    'startDate=not-a-date',
    'endDate=not-a-date',
    'startDate=2026-11-07&endDate=2026-10-01',
    'startDate=2026-10-01&startDate=2026-10-02',
  ])('returns HTTP 400 before querying services: %s', async (query) => {
    await request(app.getHttpServer())
      .get(`/accounts/${accountId}/charts?${query}`)
      .expect(400);
    expect(accounts.getUserAccount).not.toHaveBeenCalled();
    expect(transactions.getAccountTransactions).not.toHaveBeenCalled();
  });

  describe('transactions', () => {
    const get = (query: Record<string, string> | string = {}) =>
      request(app.getHttpServer())
        .get(`/accounts/${accountId}/transactions`)
        .query(query);
    const requestedRange = () => {
      const [{ startDate, endDate }] =
        transactions.getAccountTransactions.mock.calls[0];
      return [startDate.toISOString(), endDate.toISOString()];
    };

    beforeEach(() => {
      vi.useFakeTimers({
        now: new Date('2026-10-15T10:00:00Z'),
        toFake: ['Date'],
      });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('includes both days, only for an account of the user', async () => {
      await get({ startDate: '2026-08-01', endDate: '2026-08-31' }).expect(200);
      expect(accounts.getUserAccount).toHaveBeenCalledWith('owner', accountId);
      expect(requestedRange()).toEqual([
        '2026-08-01T00:00:00.000Z',
        '2026-08-31T23:59:59.999Z',
      ]);
    });
    it('uses the UTC month when an end-only timestamp crosses a year boundary', async () => {
      await get({ endDate: '2026-01-01T00:30:00+01:00' }).expect(200);
      expect(requestedRange()).toEqual([
        '2025-12-01T00:00:00.000Z',
        '2025-12-31T23:30:00.000Z',
      ]);
    });
    it('accepts a whole leap year', async () => {
      await get({ startDate: '2024-01-01', endDate: '2024-12-31' }).expect(200);
    });
    it('keeps the times that are given', async () => {
      await get({
        startDate: '2026-08-01T08:00:00Z',
        endDate: '2026-08-31T09:30:00+01:00',
      }).expect(200);
      expect(requestedRange()).toEqual([
        '2026-08-01T08:00:00.000Z',
        '2026-08-31T08:30:00.000Z',
      ]);
    });
    it('reads a time without an offset in UTC', async () => {
      vi.stubEnv('TZ', 'America/New_York');
      await get({
        startDate: '2026-08-01T00:00',
        endDate: '2026-08-31T23:59:30.5',
      }).expect(200);
      vi.unstubAllEnvs();
      expect(requestedRange()).toEqual([
        '2026-08-01T00:00:00.000Z',
        '2026-08-31T23:59:30.500Z',
      ]);
    });
    it('returns the current month by default', async () => {
      await get().expect(200);
      expect(requestedRange()).toEqual([
        '2026-10-01T00:00:00.000Z',
        // Already the 16th in Auckland.
        '2026-10-16T00:00:00.000Z',
      ]);
    });
    it('uses the default of the bound left out', async () => {
      await get({ startDate: '2026-08-01' }).expect(200);
      expect(requestedRange()[1]).toBe('2026-10-16T00:00:00.000Z');
      transactions.getAccountTransactions.mockClear();
      await get({ endDate: '2026-10-20', startDate: '' }).expect(200);
      expect(requestedRange()).toEqual([
        '2026-10-01T00:00:00.000Z',
        '2026-10-20T23:59:59.999Z',
      ]);
    });
    it('accepts the day of users ahead of or behind UTC', async () => {
      // Already the 16th in Auckland.
      await get({ startDate: '2026-10-16' }).expect(200);
      expect(requestedRange()).toEqual([
        '2026-10-16T00:00:00.000Z',
        '2026-10-16T00:00:00.000Z',
      ]);
      transactions.getAccountTransactions.mockClear();
      // Still September in New York when October starts in UTC.
      await get({ endDate: '2026-09-30' }).expect(200);
      expect(requestedRange()).toEqual([
        '2026-09-01T00:00:00.000Z',
        '2026-09-30T23:59:59.999Z',
      ]);
    });
    it.each([
      'startDate=not-a-date',
      'startDate=2026-02-31',
      'endDate=1',
      // The end is not moved for a start in the future.
      'startDate=2026-12-01',
      'startDate=2026-11-07&endDate=2026-10-01',
      'startDate=2026-08&endDate=2026-08',
      'endDate=2026',
      'startDate=2023-01-01&endDate=2024-01-02',
      'startDate=2026-10-01&startDate=2026-10-02',
    ])('returns HTTP 400 before querying services: %s', async (query) => {
      await get(query).expect(400);
      expect(accounts.getUserAccount).not.toHaveBeenCalled();
      expect(transactions.getAccountTransactions).not.toHaveBeenCalled();
    });
  });
});
