import { QueryFailedError } from 'typeorm';
/* oxlint-disable typescript/no-explicit-any */
/* oxlint-disable typescript/unbound-method */
/* oxlint-disable typescript/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { inspect } from 'node:util';
import type { Mocked } from 'vitest';
import { Job } from 'bullmq';
import { ImportDataProcessor, ImportJobData } from './import-data.processor';
import { EmailService } from '../../email/email.service';
import { UsersService } from '../../users/users.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { CsvImportEngine } from '../engines/csv-import.engine';
import { OfeImportEngine } from '../engines/ofe-import.engine';
import { JsonImportEngine } from '../engines/json-import.engine';
import { DataImportRequestDto } from '../dto/data-import-request.dto';

describe('ImportDataProcessor', () => {
  let processor: ImportDataProcessor;
  let emailService: Mocked<EmailService>;
  let usersService: Mocked<UsersService>;
  let notificationsService: Mocked<NotificationsService>;
  let csvEngine: Mocked<CsvImportEngine>;
  let ofeEngine: Mocked<OfeImportEngine>;
  let jsonEngine: Mocked<JsonImportEngine>;

  const mockUserId = 'user-123';
  const mockUserEmail = 'test@example.com';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImportDataProcessor,
        {
          provide: EmailService,
          useValue: {
            sendImportCompletionEmail: vi.fn(),
            sendImportErrorEmail: vi.fn(),
          },
        },
        {
          provide: UsersService,
          useValue: {
            findUserData: vi.fn(),
          },
        },
        {
          provide: NotificationsService,
          useValue: {
            createSystemNotification: vi.fn(),
          },
        },
        {
          provide: CsvImportEngine,
          useValue: {
            formatLabel: 'CSV',
            execute: vi.fn(),
          },
        },
        {
          provide: OfeImportEngine,
          useValue: {
            formatLabel: 'OFE',
            execute: vi.fn(),
          },
        },
        {
          provide: JsonImportEngine,
          useValue: {
            formatLabel: 'JSON',
            execute: vi.fn(),
          },
        },
      ],
    }).compile();

    processor = module.get<ImportDataProcessor>(ImportDataProcessor);
    emailService = module.get(EmailService);
    usersService = module.get(UsersService);
    notificationsService = module.get(NotificationsService);
    csvEngine = module.get(CsvImportEngine);
    ofeEngine = module.get(OfeImportEngine);
    jsonEngine = module.get(JsonImportEngine);

    usersService.findUserData.mockResolvedValue({
      id: mockUserId,
      email: mockUserEmail,
      name: 'Test User',
      language: 'es',
      default_currency: 'GBP',
    } as any);

    notificationsService.createSystemNotification.mockResolvedValue({} as any);

    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  describe('process', () => {
    it('should route CSV import to csv engine', async () => {
      const dto: DataImportRequestDto = {
        format: 'csv',
        csvData: [
          {
            date: '2024-01-01',
            amount: '50',
            description: 'Test',
            account: 'Acc',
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
          Acc: { id: 'acc-1', name: 'Acc', shouldCreate: false },
        },
        categoryMappings: {},
      };

      const job = {
        id: 'job-1',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      csvEngine.execute.mockResolvedValue({ processed: 1, failed: 0 });

      const result = await processor.process(job);

      expect(csvEngine.execute).toHaveBeenCalledWith(
        mockUserId,
        dto,
        expect.any(Function),
      );
      expect(result).toEqual({ processed: 1, failed: 0 });
    });

    it('should route OFE import to ofe engine', async () => {
      const dto: DataImportRequestDto = {
        format: 'ofe',
        ofeContent:
          '<OFX><STMTTRN><DTPOSTED>20240101</DTPOSTED><TRNAMT>100</TRNAMT><NAME>Test</NAME></STMTTRN></OFX>',
      };

      const job = {
        id: 'job-2',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      ofeEngine.execute.mockResolvedValue({ processed: 1, failed: 0 });

      const result = await processor.process(job);

      expect(ofeEngine.execute).toHaveBeenCalledWith(
        mockUserId,
        dto,
        expect.any(Function),
      );
      expect(result).toEqual({ processed: 1, failed: 0 });
    });

    it('should route JSON import to json engine', async () => {
      const dto: DataImportRequestDto = {
        format: 'json',
        jsonContent: JSON.stringify([
          { date: '2024-01-01', amount: 100, description: 'Test tx' },
        ]),
      };

      const job = {
        id: 'job-3',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      jsonEngine.execute.mockResolvedValue({ processed: 1, failed: 0 });

      const result = await processor.process(job);

      expect(jsonEngine.execute).toHaveBeenCalledWith(
        mockUserId,
        dto,
        expect.any(Function),
      );
      expect(result).toEqual({ processed: 1, failed: 0 });
    });

    it('should default to CSV when format is not specified', async () => {
      const dto = {} as DataImportRequestDto;

      const job = {
        id: 'job-4',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      csvEngine.execute.mockResolvedValue({ processed: 0, failed: 0 });

      await processor.process(job);

      expect(csvEngine.execute).toHaveBeenCalled();
    });

    it('should throw for unsupported format', async () => {
      const dto = { format: 'xml' as any } as DataImportRequestDto;

      const job = {
        id: 'job-5',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      await expect(processor.process(job)).rejects.toThrow(
        'Unsupported import format: xml',
      );
    });

    it('should send success notification email after import', async () => {
      const dto: DataImportRequestDto = {
        format: 'csv',
        csvData: [],
        fieldMappings: {
          account: 'a',
          date: 'd',
          amount: 'a',
          description: 'd',
          notes: 'n',
          category: 'c',
        },
        accountMappings: {},
        categoryMappings: {},
      };

      const job = {
        id: 'job-6',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      csvEngine.execute.mockResolvedValue({ processed: 5, failed: 1 });

      await processor.process(job);

      expect(emailService.sendImportCompletionEmail).toHaveBeenCalledWith({
        to: mockUserEmail,
        userName: 'Test User',
        language: 'es',
        processedCount: 5,
        failedCount: 1,
      });
    });

    it('should use the request language when the user has not saved one', async () => {
      usersService.findUserData.mockResolvedValue({
        id: mockUserId,
        email: mockUserEmail,
        language: null,
      } as any);
      vi.spyOn(csvEngine, 'execute').mockResolvedValue({
        processed: 1,
        failed: 0,
      });

      await processor.process({
        id: 'job',
        data: { userId: mockUserId, dto: { format: 'csv' }, language: 'es' },
      } as Job<ImportJobData>);

      expect(emailService.sendImportCompletionEmail).toHaveBeenCalledWith(
        expect.objectContaining({ language: 'es' }),
      );
    });

    it('should send error notification email when engine throws', async () => {
      const dto: DataImportRequestDto = {
        format: 'ofe',
        ofeContent: 'invalid-content',
      };

      const job = {
        id: 'job-7',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      ofeEngine.execute.mockRejectedValue(new Error('Parse error'));

      await expect(processor.process(job)).rejects.toThrow('OFE import failed');

      expect(emailService.sendImportErrorEmail).toHaveBeenCalledWith({
        to: mockUserEmail,
        userName: 'Test User',
        language: 'es',
        errorMessage: 'Parse error',
      });
    });

    it('tells the user what failed but not the error that is reported', async () => {
      const dto: DataImportRequestDto = { format: 'csv' };
      const job = {
        id: 'job-10',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;
      const message = 'Category mapping for "Groceries" could not be created';
      csvEngine.execute.mockRejectedValue(new Error(message));

      const error: unknown = await processor
        .process(job)
        .catch((e: unknown) => e);

      expect(error).toMatchObject({ message: 'CSV import failed: Error' });
      expect(inspect(error, { showHidden: true })).not.toContain('Groceries');
      expect(emailService.sendImportErrorEmail).toHaveBeenCalledWith(
        expect.objectContaining({ errorMessage: message }),
      );
    });

    it('should send success notification to user after import', async () => {
      const dto: DataImportRequestDto = {
        format: 'json',
        jsonContent: '[]',
      };

      const job = {
        id: 'job-8',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      jsonEngine.execute.mockResolvedValue({ processed: 0, failed: 0 });

      await processor.process(job);

      expect(
        notificationsService.createSystemNotification,
      ).toHaveBeenCalledWith({
        userId: mockUserId,
        message: 'Import data finished successfully',
        icon: '🔔',
        type: expect.any(String),
      });
    });

    it('says how many rows were not imported', async () => {
      csvEngine.execute.mockResolvedValue({ processed: 2, failed: 1 });

      await processor.process({
        id: 'job',
        data: { userId: mockUserId, dto: { format: 'csv' } },
      } as Job);

      expect(
        notificationsService.createSystemNotification,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          icon: '⚠️',
          message:
            'Import data finished. Transactions imported: 2. Rows that could not be read: 1.',
        }),
      );
    });

    const withCode = (code: string) =>
      Object.assign(new Error('SECRET'), { code });

    it.each([
      [new QueryFailedError('SECRET', [], withCode('22021')), 'check the file'],
      [new QueryFailedError('SECRET', [], withCode('40P01')), 'try again'],
      [withCode('ECONNREFUSED'), 'try again'],
    ])('does not send the user an internal error', async (error, advice) => {
      csvEngine.execute.mockRejectedValue(error);

      await expect(
        processor.process({
          id: 'job',
          data: { userId: mockUserId, dto: { format: 'csv' } },
        } as Job),
      ).rejects.toThrow('CSV import failed');

      expect(emailService.sendImportErrorEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          errorMessage: expect.stringMatching(
            new RegExp(`^(?!.*SECRET).*nothing was imported. Please ${advice}`),
          ),
        }),
      );
      expect(emailService.sendImportCompletionEmail).not.toHaveBeenCalled();
    });

    it('should send error notification to user when engine throws', async () => {
      const dto: DataImportRequestDto = {
        format: 'csv',
        csvData: [],
        fieldMappings: {
          account: 'a',
          date: 'd',
          amount: 'a',
          description: 'd',
          notes: 'n',
          category: 'c',
        },
        accountMappings: {},
        categoryMappings: {},
      };

      const job = {
        id: 'job-9',
        data: { userId: mockUserId, dto } as ImportJobData,
        updateProgress: vi.fn(),
      } as unknown as Job<ImportJobData>;

      csvEngine.execute.mockRejectedValue(new Error('DB error'));

      await expect(processor.process(job)).rejects.toThrow('CSV import failed');

      expect(
        notificationsService.createSystemNotification,
      ).toHaveBeenCalledWith({
        userId: mockUserId,
        message: 'Import data finished with error',
        icon: '⚠️',
        type: expect.any(String),
      });
    });
  });
});
