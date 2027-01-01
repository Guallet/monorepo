import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { getQueueToken } from '@nestjs/bullmq';
import { DataImporterController } from 'src/features/data-importer/data-importer.controller';
import { IMPORT_DATA_QUEUE } from 'src/features/data-importer/processors/import-data.processor';
import { ImportJobsCleanupListener } from 'src/features/data-importer/import-jobs-cleanup.listener';
import { UsersService } from 'src/features/users/users.service';
import type { Server } from 'node:http';
import request from 'supertest';
import { DataExporterController } from 'src/features/data-exporter/data-exporter.controller';
import { EXPORT_DATA_QUEUE } from 'src/features/data-exporter/processors/export-data.processor';
import type { AuthenticatedRequest } from './api-auth.guard';
import { UserPrincipal } from './user-principal';

describe('UserThrottlerGuard', () => {
  let app: INestApplication<Server>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }])],
      controllers: [DataExporterController, DataImporterController],
      providers: [
        {
          provide: getQueueToken(IMPORT_DATA_QUEUE),
          useValue: { add: vi.fn().mockResolvedValue({ id: 'job' }) },
        },
        {
          provide: UsersService,
          useValue: {
            findUserData: vi.fn().mockResolvedValue({ id: 'owner' }),
          },
        },
        {
          provide: ImportJobsCleanupListener,
          useValue: { removeJob: vi.fn() },
        },
        {
          provide: getQueueToken(EXPORT_DATA_QUEUE),
          useValue: { add: vi.fn().mockResolvedValue({ id: '1' }) },
        },
      ],
    }).compile();
    app = module.createNestApplication<INestApplication<Server>>({
      logger: false,
    });
    // As ApiAuthGuard does. All of these requests come from one address.
    app.use((req: AuthenticatedRequest, _res: unknown, next: () => void) => {
      const user = req.headers['x-user'];
      if (typeof user === 'string') {
        req.principal = new UserPrincipal(user, `${user}@example.com`);
      }
      next();
    });
    await app.init();
  });

  afterAll(() => app.close());

  const exportData = (user?: string) => {
    const call = request(app.getHttpServer()).post('/data/export').send({});
    return user ? call.set('x-user', user) : call;
  };

  it('stops one user and not another at the same address', async () => {
    for (let count = 0; count < 5; count += 1) {
      await exportData('first').expect(202);
    }

    const refused = await exportData('first').expect(429);
    expect(Number(refused.headers['retry-after'])).toBeGreaterThan(0);
    await exportData('second').expect(202);
  });

  it('limits imports independently for users behind one proxy', async () => {
    const send = (user: string) =>
      request(app.getHttpServer())
        .post('/data/import')
        .set('x-user', user)
        .send({ format: 'csv' });
    for (let i = 0; i < 10; i++) await send('first').expect(202);
    await send('first').expect(429);
    await send('second').expect(202);
  });

  it('counts requests without a user per address', async () => {
    const statuses: number[] = [];
    for (let count = 0; count < 6; count += 1) {
      statuses.push((await exportData()).status);
    }

    expect(statuses.slice(0, 5)).not.toContain(429);
    expect(statuses[5]).toBe(429);
  });
});
