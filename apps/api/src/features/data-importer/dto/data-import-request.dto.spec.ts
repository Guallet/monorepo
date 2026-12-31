import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import { Test } from '@nestjs/testing';
import express from 'express';
import type { Server } from 'node:http';
import request from 'supertest';
import { UsersService } from '../../users/users.service';
import { IMPORT_LIMITS } from '../constants/import-limits';
import { DataImporterController } from '../data-importer.controller';
import { ImportJobsCleanupListener } from '../import-jobs-cleanup.listener';
import { IMPORT_DATA_QUEUE } from '../processors/import-data.processor';

const ACCOUNT_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const TOO_LONG = 'x'.repeat(IMPORT_LIMITS.textLength + 1);
const LONGEST = 'x'.repeat(IMPORT_LIMITS.textLength);

const csv = (changes: Record<string, unknown> = {}) => ({
  format: 'csv',
  csvData: [{ Date: '2026-01-31', Amount: '-12.50', Text: 'Rent', Shop: '' }],
  fieldMappings: {
    account: '',
    date: 'Date',
    amount: 'Amount',
    description: 'Text',
    notes: '',
    category: 'Shop',
  },
  accountMappings: {
    default: { id: ACCOUNT_ID, name: 'Everyday', shouldCreate: false },
  },
  categoryMappings: { Food: { name: 'Food', shouldCreate: true } },
  ...changes,
});
const ofeTransaction =
  '<STMTTRN><DTPOSTED>20260131<TRNAMT>-12.50<NAME>Rent</STMTTRN>';
const ofe = (ofeContent: unknown) => ({ format: 'ofe', ofeContent });
const json = (transactions: unknown) => ({
  format: 'json',
  jsonContent: JSON.stringify(transactions),
});
const jsonText = (jsonContent: string) => ({ format: 'json', jsonContent });
/** Rows with these accounts, and mappings with these keys. */
const withAccounts = (accounts: unknown[], keys: string[]) =>
  csv({
    csvData: accounts.map((Account) => ({ ...csv().csvData[0], Account })),
    fieldMappings: { ...csv().fieldMappings, account: 'Account' },
    accountMappings: Object.fromEntries(
      keys.map((key) => [key, { name: 'New', shouldCreate: true }]),
    ),
  });
const mappings = (count: number) =>
  Object.fromEntries(
    Array.from({ length: count }, (_, index) => [
      `m${index}`,
      { name: `m${index}`, shouldCreate: true },
    ]),
  );
const columns = (count: number) => ({
  ...csv().csvData[0],
  ...Object.fromEntries(
    Array.from({ length: count - 4 }, (_, index) => [`c${index}`, '']),
  ),
});

describe('POST /data/import validation', () => {
  let app: INestApplication<Server>;
  const queue = { add: vi.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [DataImporterController],
      providers: [
        { provide: getQueueToken(IMPORT_DATA_QUEUE), useValue: queue },
        {
          provide: UsersService,
          useValue: { findUserData: () => Promise.resolve({ id: 'user-1' }) },
        },
        { provide: ImportJobsCleanupListener, useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication({ bodyParser: false, logger: false });
    // The same as in main.ts.
    app.use(express.json({ limit: '10mb' }));
    app.use(
      (req: { principal: unknown }, _response: unknown, next: () => void) => {
        req.principal = { id: 'user-1' };
        next();
      },
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(() => app.close());

  beforeEach(() => {
    vi.clearAllMocks();
    queue.add.mockResolvedValue({ id: 'job-1' });
  });

  const send = (body: object) =>
    request(app.getHttpServer()).post('/data/import').send(body);

  it.each<[string, object]>([
    ['CSV', csv()],
    ['CSV without categories', csv({ categoryMappings: undefined })],
    [
      'CSV with every type of cell',
      csv({
        csvData: [{ Date: '2026-01-31', Amount: -1, Text: null, Shop: true }],
      }),
    ],
    [
      'CSV that leaves a category out',
      csv({ categoryMappings: { Food: { name: '', shouldCreate: false } } }),
    ],
    [
      'CSV with the longest cell',
      csv({ csvData: [{ Date: LONGEST, Amount: 1 }] }),
    ],
    [
      'CSV with the most columns',
      csv({ csvData: [columns(IMPORT_LIMITS.columns)] }),
    ],
    [
      'CSV with the most mappings',
      csv({
        accountMappings: {
          ...csv().accountMappings,
          ...mappings(IMPORT_LIMITS.mappings - 1),
        },
        categoryMappings: mappings(IMPORT_LIMITS.mappings),
      }),
    ],
    [
      'CSV with an account column',
      withAccounts(['Everyday', '', ' ', 1], ['Everyday', 'default', '1']),
    ],
    ['CSV without any account', withAccounts(['', '  '], ['default'])],
    [
      'CSV with an account named "default"',
      withAccounts(['default', 'Savings'], ['default', 'Savings']),
    ],
    [
      'JSON with the longest number',
      jsonText(
        `[{"date":"","amount":${'1'.repeat(IMPORT_LIMITS.textLength)}}]`,
      ),
    ],
    ['OFE', ofe(`<OFX>${ofeTransaction}${ofeTransaction}</OFX>`)],
    ['JSON', json([{ date: '2026-01-31', amount: -12.5 }])],
    [
      'JSON with every field',
      json([
        {
          date: '2026-01-31',
          amount: '-12.50',
          description: 'Rent',
          notes: null,
          account: 'Everyday',
          currency: 'GBP',
          category: 'Home',
        },
      ]),
    ],
    [
      'JSON with the most rows',
      json(Array(IMPORT_LIMITS.rows).fill({ date: '', amount: 1 })),
    ],
  ])('queues a valid import: %s', async (_name, body) => {
    await send(body).expect(202);

    expect(queue.add).toHaveBeenCalledOnce();
    const [, job] = queue.add.mock.calls[0] as [string, { dto: object }];
    expect(job.dto).toEqual(JSON.parse(JSON.stringify(body)));
  });

  const mapping = (change: object) => ({
    default: { id: ACCOUNT_ID, name: 'Everyday', shouldCreate: false },
    other: { id: ACCOUNT_ID, name: 'Other', shouldCreate: false, ...change },
  });

  it.each<[string, object]>([
    ['csvData is required for csv imports', csv({ csvData: undefined })],
    ['csvData is required for csv imports', csv({ csvData: null })],
    ['csvData must be a list of rows', csv({ csvData: { a: 1 } })],
    ['csvData has no transactions', csv({ csvData: [] })],
    [
      'csvData row 2 must be an object',
      csv({ csvData: [csv().csvData[0], 'a'] }),
    ],
    ['csvData row 1 must be an object', csv({ csvData: [null] })],
    ['csvData row 1 must be an object', csv({ csvData: [['a']] })],
    [
      'csvData row 1 has a list or an object in a cell',
      csv({ csvData: [{ Date: '', Amount: { a: 1 } }] }),
    ],
    [
      'csvData row 1 has a list or an object in a cell',
      csv({ csvData: [{ Date: '', Amount: ['1'] }] }),
    ],
    [
      'csvData row 1 has a cell or a column name longer than 10000 characters',
      csv({ csvData: [{ Date: '', Amount: TOO_LONG }] }),
    ],
    [
      'csvData row 1 has a cell or a column name longer than 10000 characters',
      csv({ csvData: [{ Date: '', Amount: 1, [TOO_LONG]: 1 }] }),
    ],
    [
      'csvData row 1 has more than 200 columns',
      csv({ csvData: [columns(IMPORT_LIMITS.columns + 1)] }),
    ],
    [
      'csvData has more than 100000 transactions',
      csv({
        csvData: Array(IMPORT_LIMITS.rows + 1).fill({ Date: '', Amount: 1 }),
      }),
    ],

    [
      'fieldMappings is required for csv imports',
      csv({ fieldMappings: undefined }),
    ],
    ['fieldMappings must be an object', csv({ fieldMappings: ['Date'] })],
    [
      'fieldMappings needs the column of the date',
      csv({ fieldMappings: { amount: 'Amount' } }),
    ],
    [
      'fieldMappings needs the column of the amount',
      csv({ fieldMappings: { date: 'Date', amount: '' } }),
    ],
    [
      'fieldMappings has a column for the date that is not in csvData',
      csv({ fieldMappings: { date: 'date', amount: 'Amount' } }),
    ],
    [
      'fieldMappings notes must be text',
      csv({
        fieldMappings: { date: 'Date', amount: 'Amount', notes: { a: 1 } },
      }),
    ],

    [
      'accountMappings is required for csv imports',
      csv({ accountMappings: undefined }),
    ],
    [
      'accountMappings needs at least one account',
      csv({ accountMappings: {} }),
    ],
    ['accountMappings must be an object', csv({ accountMappings: [] })],
    [
      'accountMappings mapping 1 must be an object',
      csv({ accountMappings: { default: 'Everyday' } }),
    ],
    [
      'accountMappings mapping 2 must have a UUID as its id',
      csv({ accountMappings: mapping({ id: '1' }) }),
    ],
    [
      'accountMappings mapping 2 must have a UUID as its id',
      csv({ accountMappings: mapping({ id: { a: 1 } }) }),
    ],
    [
      'accountMappings mapping 2 must have a name',
      csv({ accountMappings: mapping({ name: 1 }) }),
    ],
    [
      'accountMappings mapping 2 must have shouldCreate as true or false',
      csv({ accountMappings: mapping({ shouldCreate: 'yes' }) }),
    ],
    [
      'accountMappings mapping 2 needs a name to create it',
      csv({
        accountMappings: mapping({ id: null, name: ' ', shouldCreate: true }),
      }),
    ],
    [
      'accountMappings mapping 2 needs an id, or shouldCreate',
      csv({ accountMappings: mapping({ id: undefined }) }),
    ],
    [
      'accountMappings mapping 2 is longer than 10000 characters',
      csv({ accountMappings: mapping({ name: TOO_LONG }) }),
    ],
    [
      'accountMappings needs "default", because row 1 has no account',
      csv({ accountMappings: { Checking: csv().accountMappings.default } }),
    ],
    [
      'accountMappings needs "default", because row 2 has no account',
      withAccounts(['Checking', ' '], ['Checking']),
    ],
    ...['', '  ', null].map((blank): [string, object] => [
      'accountMappings can\'t tell rows without an account from the account "default". Rename that account in the file',
      withAccounts([blank, 'default'], ['default']),
    ]),
    [
      'accountMappings has no mapping for the account of row 2',
      withAccounts(['Checking', 'checking'], ['Checking', 'default']),
    ],
    [
      'accountMappings has more than 1000 mappings',
      csv({ accountMappings: mappings(IMPORT_LIMITS.mappings + 1) }),
    ],

    ['categoryMappings must be an object', csv({ categoryMappings: 'Food' })],
    [
      'categoryMappings mapping 1 must be an object',
      csv({ categoryMappings: { Food: null } }),
    ],
    [
      'categoryMappings mapping 2 must have a UUID as its id',
      csv({ categoryMappings: mapping({ id: '1' }) }),
    ],
    [
      'categoryMappings has more than 1000 mappings',
      csv({ categoryMappings: mappings(IMPORT_LIMITS.mappings + 1) }),
    ],

    ['ofeContent is required for ofe imports', { format: 'ofe' }],
    ['ofeContent must be text', ofe({ a: 1 })],
    ['ofeContent has no transactions', ofe('')],
    ['ofeContent has no transactions', ofe('<OFX></OFX>')],
    [
      'ofeContent has a transaction without a start or an end',
      ofe(`${ofeTransaction}<STMTTRN>`),
    ],
    [
      'ofeContent has a transaction without a start or an end',
      ofe('</STMTTRN><STMTTRN>'),
    ],
    [
      'ofeContent has a transaction without a start or an end',
      ofe('<STMTTRN><STMTTRN></STMTTRN></STMTTRN>'),
    ],
    [
      'ofeContent has a transaction without a start or an end',
      ofe(`${ofeTransaction}</STMTTRN>`),
    ],
    [
      'ofeContent has a value longer than 10000 characters',
      ofe(ofeTransaction.replace('Rent', TOO_LONG)),
    ],
    [
      'ofeContent has more than 100000 transactions',
      ofe('<STMTTRN>'.repeat(IMPORT_LIMITS.rows + 1)),
    ],

    ['jsonContent is required for json imports', { format: 'json' }],
    ['jsonContent must be text', { format: 'json', jsonContent: [] }],
    ['jsonContent is not valid JSON', { format: 'json', jsonContent: '[{' }],
    ['jsonContent must be a list of transactions', json({ date: '' })],
    ['jsonContent has no transactions', json([])],
    [
      'jsonContent transaction 2 must be an object',
      json([{ date: '', amount: 1 }, null]),
    ],
    [
      'jsonContent transaction 1 must have a date as text',
      json([{ amount: 1 }]),
    ],
    [
      'jsonContent transaction 1 must have an amount as a number or text',
      json([{ date: '', amount: { a: 1 } }]),
    ],
    [
      'jsonContent transaction 1 must have its notes as text',
      json([{ date: '', amount: 1, notes: ['a'] }]),
    ],
    [
      'jsonContent transaction 1 has a value longer than 10000 characters',
      json([{ date: '', amount: 1, notes: TOO_LONG }]),
    ],
    [
      'jsonContent transaction 1 has a value longer than 10000 characters',
      jsonText(
        `[{"date":"","amount":${'1'.repeat(IMPORT_LIMITS.textLength + 1)}}]`,
      ),
    ],
    [
      'jsonContent has more than 100000 transactions',
      json(Array(IMPORT_LIMITS.rows + 1).fill({})),
    ],

    // Content of another format is ignored, but must not reach the queue either.
    ['csvData must be a list of rows', { ...ofe(ofeTransaction), csvData: 1 }],
  ])('refuses it without queueing: %s', async (message, body) => {
    const response = await send(body).expect(400);

    expect((response.body as { message: string[] }).message).toEqual([message]);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('refuses an unknown format', async () => {
    await send({ format: 'xml' }).expect(400);
    await send({}).expect(400);

    expect(queue.add).not.toHaveBeenCalled();
  });

  it('refuses a request over 10 MB', async () => {
    await send(ofe('x'.repeat(10 * 1024 * 1024))).expect(413);

    expect(queue.add).not.toHaveBeenCalled();
  });
});
