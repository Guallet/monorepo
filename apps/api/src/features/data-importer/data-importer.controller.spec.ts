/* oxlint-disable typescript/no-explicit-any */
/* oxlint-disable typescript/unbound-method */
/* oxlint-disable typescript/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Mocked } from 'vitest';
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { DataImporterController } from './data-importer.controller';
import { ImportJobsCleanupListener } from './import-jobs-cleanup.listener';
import { UsersService } from '../users/users.service';
import { UserPrincipal } from 'src/auth/user-principal';
import { DataImportRequestDto } from './dto/data-import-request.dto';
import { getQueueToken } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import {
  IMPORT_DATA_QUEUE,
  IMPORT_DATA_JOB,
  SUPPORTED_IMPORT_FORMATS,
} from './processors/import-data.processor';

describe('DataImporterController', () => {
  let controller: DataImporterController;
  let importQueue: Mocked<Queue>;
  const redis = {
    hmget: vi.fn(),
  };

  const mockUser: UserPrincipal = new UserPrincipal(
    'user-123',
    'test@example.com',
    [],
  );

  const usersService = { findUserData: vi.fn() };
  const importJobsCleanup = { removeJob: vi.fn() };

  beforeEach(async () => {
    const mockQueue = {
      add: vi.fn(),
      getBackend: vi.fn().mockReturnValue({ client: Promise.resolve(redis) }),
      toKey: vi.fn((id: string) => `bull:import-data:${id}`),
      getJobState: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      imports: [ThrottlerModule.forRoot([])],
      controllers: [DataImporterController],
      providers: [
        {
          provide: getQueueToken(IMPORT_DATA_QUEUE),
          useValue: mockQueue,
        },
        {
          provide: UsersService,
          useValue: usersService,
        },
        {
          provide: ImportJobsCleanupListener,
          useValue: importJobsCleanup,
        },
      ],
    }).compile();

    controller = module.get<DataImporterController>(DataImporterController);
    importQueue = module.get(getQueueToken(IMPORT_DATA_QUEUE));

    vi.clearAllMocks();
    usersService.findUserData.mockResolvedValue({ id: mockUser.id });
    redis.hmget.mockResolvedValue([null, null, null]);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('importData', () => {
    it('should remove the job when the user lookup fails', async () => {
      importQueue.add.mockResolvedValue({ id: 'user-123_job' } as Job);
      usersService.findUserData.mockRejectedValue(new Error('database down'));

      await expect(
        controller.importData(mockUser, { format: 'ofe', ofeContent: 'file' }),
      ).rejects.toThrow('database down');

      expect(importJobsCleanup.removeJob).toHaveBeenCalledExactlyOnceWith(
        'user-123_job',
        'user-123',
      );
    });

    it('should remove the job when the user was deleted meanwhile', async () => {
      importQueue.add.mockResolvedValue({ id: 'user-123_job' } as Job);
      usersService.findUserData.mockResolvedValue(null);

      await expect(
        controller.importData(mockUser, { format: 'ofe', ofeContent: 'file' }),
      ).rejects.toThrow(UnauthorizedException);

      expect(importJobsCleanup.removeJob).toHaveBeenCalledExactlyOnceWith(
        'user-123_job',
        'user-123',
      );
      expect(importQueue.add.mock.invocationCallOrder[0]).toBeLessThan(
        usersService.findUserData.mock.invocationCallOrder[0],
      );
    });

    it('should enqueue CSV import job and return accepted response', async () => {
      const dto: DataImportRequestDto = {
        format: 'csv',
        csvData: [
          {
            date: '2024-01-01',
            amount: '100.00',
            description: 'Test transaction',
            account: 'Test Account',
            notes: '',
            category: '',
          },
        ],
        fieldMappings: {
          account: 'account',
          date: 'date',
          amount: 'amount',
          description: 'description',
          notes: 'notes',
          category: 'category',
        },
        accountMappings: {
          'Test Account': {
            name: 'Test Account',
            shouldCreate: true,
          },
        },
        categoryMappings: {},
      };

      importQueue.add.mockImplementation(
        async (_name, _data, options) => ({ id: options?.jobId }) as Job,
      );

      const result = await controller.importData(mockUser, dto);

      expect(importQueue.add).toHaveBeenCalledWith(
        IMPORT_DATA_JOB,
        { userId: mockUser.id, dto },
        {
          jobId: expect.stringMatching(/^user-123_[0-9a-f-]{36}$/),
          removeOnComplete: 100,
          removeOnFail: 50,
        },
      );
      expect(result).toEqual({
        jobId: expect.stringMatching(/^user-123_[0-9a-f-]{36}$/),
        message:
          'CSV import started. You will receive an email when the import is complete.',
        processedCount: 0,
        failedCount: 0,
      });
    });

    it('should enqueue OFE import job and return accepted response', async () => {
      const dto: DataImportRequestDto = {
        format: 'ofe',
        ofeContent:
          '<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST><STMTTRN><DTPOSTED>20240101</DTPOSTED><TRNAMT>1</TRNAMT><NAME>Test</NAME></STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>',
      };

      const mockJob = { id: 'job-234' } as Job;
      importQueue.add.mockResolvedValue(mockJob as any);

      const result = await controller.importData(mockUser, dto);

      expect(importQueue.add).toHaveBeenCalledWith(
        IMPORT_DATA_JOB,
        { userId: mockUser.id, dto },
        {
          jobId: expect.stringMatching(/^user-123_[0-9a-f-]{36}$/),
          removeOnComplete: 100,
          removeOnFail: 50,
        },
      );
      expect(result).toEqual({
        jobId: 'job-234',
        message:
          'OFE import started. You will receive an email when the import is complete.',
        processedCount: 0,
        failedCount: 0,
      });
    });

    it('should enqueue JSON import job and return accepted response', async () => {
      const dto: DataImportRequestDto = {
        format: 'json',
        jsonContent: JSON.stringify([
          { date: '2024-01-01', amount: 100, description: 'Test' },
        ]),
      };

      const mockJob = { id: 'job-345' } as Job;
      importQueue.add.mockResolvedValue(mockJob as any);

      const result = await controller.importData(mockUser, dto);

      expect(importQueue.add).toHaveBeenCalledWith(
        IMPORT_DATA_JOB,
        { userId: mockUser.id, dto },
        {
          jobId: expect.stringMatching(/^user-123_[0-9a-f-]{36}$/),
          removeOnComplete: 100,
          removeOnFail: 50,
        },
      );
      expect(result).toEqual({
        jobId: 'job-345',
        message:
          'JSON import started. You will receive an email when the import is complete.',
        processedCount: 0,
        failedCount: 0,
      });
    });

    it('should handle queue errors gracefully', async () => {
      const dto: DataImportRequestDto = {
        format: 'csv',
        csvData: [],
        fieldMappings: {
          account: 'account',
          date: 'date',
          amount: 'amount',
          description: 'description',
          notes: 'notes',
          category: 'category',
        },
        accountMappings: {},
        categoryMappings: {},
      };

      importQueue.add.mockRejectedValue(new Error('Queue error'));

      await expect(controller.importData(mockUser, dto)).rejects.toThrow(
        'Queue error',
      );
    });

    it('should default to CSV format when format is not specified', async () => {
      const dto = {
        format: undefined as any,
        csvData: [],
        fieldMappings: {
          account: 'account',
          date: 'date',
          amount: 'amount',
          description: 'description',
          notes: 'notes',
          category: 'category',
        },
        accountMappings: {},
        categoryMappings: {},
      } as DataImportRequestDto;

      const mockJob = { id: 'job-456' } as Job;
      importQueue.add.mockResolvedValue(mockJob as any);

      const result = await controller.importData(mockUser, dto);

      expect(result.message).toContain('import started');
    });

    it('should return 400 for an unsupported format', async () => {
      const dto = { format: 'xml' as any } as DataImportRequestDto;

      await expect(controller.importData(mockUser, dto)).rejects.toThrow(
        BadRequestException,
      );
      await expect(controller.importData(mockUser, dto)).rejects.toThrow(
        `Unsupported import format "xml". Supported formats: ${SUPPORTED_IMPORT_FORMATS.join(', ')}`,
      );
      expect(importQueue.add).not.toHaveBeenCalled();
    });
  });

  describe('getImportStatus', () => {
    it('returns progress and result for the owner', async () => {
      importQueue.getJobState.mockResolvedValue('completed');
      redis.hmget.mockResolvedValue([
        '100',
        JSON.stringify({ processed: 9, failed: 1 }),
        null,
      ]);
      await expect(
        controller.getImportStatus(mockUser, 'user-123_job-123'),
      ).resolves.toEqual({
        status: 'completed',
        progress: 100,
        processedCount: 9,
        failedCount: 1,
      });
    });

    it('hides another user’s job', async () => {
      await expect(
        controller.getImportStatus(mockUser, 'other-user_job-123'),
      ).rejects.toThrow(NotFoundException);
      expect(importQueue.getJobState).not.toHaveBeenCalled();
    });

    it('reports a failed job without exposing its internal error', async () => {
      importQueue.getJobState.mockResolvedValue('failed');
      redis.hmget.mockResolvedValue([
        '40',
        null,
        'database password was rejected',
      ]);
      await expect(
        controller.getImportStatus(mockUser, 'user-123_job-123'),
      ).resolves.toEqual({
        status: 'failed',
        progress: 40,
        processedCount: 0,
        failedCount: 0,
        error: 'The import could not be completed.',
      });
    });

    it('does not hydrate the import payload while checking status', async () => {
      importQueue.getJobState.mockResolvedValue('active');
      redis.hmget.mockResolvedValue(['25', null, null]);
      await expect(
        controller.getImportStatus(mockUser, 'user-123_job-123'),
      ).resolves.toMatchObject({ status: 'running', progress: 25 });
      expect(redis.hmget).toHaveBeenCalledWith(
        'bull:import-data:user-123_job-123',
        'progress',
        'returnvalue',
        'failedReason',
      );
    });
  });
});
