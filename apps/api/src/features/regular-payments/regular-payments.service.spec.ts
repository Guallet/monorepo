import { Test, TestingModule } from '@nestjs/testing';
import { RegularPaymentsService } from './regular-payments.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { Account } from '../accounts/entities/account.entity';
import { Category } from '../categories/entities/category.entity';
import {
  RecurrenceCadence,
  RecurringPaymentType,
  RegularPayment,
} from './entities/regular-payment.entity';
import { CreateRegularPaymentDto } from './dto/create-regular-payment.dto';
import { UpdateRegularPaymentDto } from './dto/update-regular-payment.dto';
import { NotFoundException, BadRequestException } from '@nestjs/common';

describe('RegularPaymentsService', () => {
  let service: RegularPaymentsService;

  const mockRegularPaymentRepository = {
    find: vi.fn(),
    findOne: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
  };

  const mockCategoryRepository = {
    findOne: vi.fn(),
  };

  const mockAccountRepository = { exists: vi.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegularPaymentsService,
        {
          provide: getRepositoryToken(RegularPayment),
          useValue: mockRegularPaymentRepository,
        },
        {
          provide: getRepositoryToken(Category),
          useValue: mockCategoryRepository,
        },
        {
          provide: getRepositoryToken(Account),
          useValue: mockAccountRepository,
        },
      ],
    }).compile();

    service = module.get<RegularPaymentsService>(RegularPaymentsService);

    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('keeps an explicit null date undated and preserves the omitted-date default', async () => {
      const dto: CreateRegularPaymentDto = {
        name: 'Reading app',
        amount: 9.99,
        currency: 'USD',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
      };
      await service.create({
        userId: 'user-123',
        createRegularPaymentDto: { ...dto, startDate: null },
      });
      expect(mockRegularPaymentRepository.save).toHaveBeenLastCalledWith(
        expect.objectContaining({ user_id: 'user-123', startDate: null }),
      );
      await service.create({
        userId: 'user-123',
        createRegularPaymentDto: dto,
      });
      expect(mockRegularPaymentRepository.save).toHaveBeenLastCalledWith(
        expect.objectContaining({ startDate: expect.any(Date) }),
      );
    });
    it('should create a new regular payment without category', async () => {
      const userId = 'user-123';
      const createDto: CreateRegularPaymentDto = {
        name: 'Netflix',
        amount: 12.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: '2024-01-15',
        imageUrl: 'https://example.com/netflix.png',
      };

      const savedPayment: Partial<RegularPayment> = {
        id: 'payment-1',
        user_id: userId,
        ...createDto,
        startDate: new Date('2024-01-15'),
      };

      mockRegularPaymentRepository.save.mockResolvedValue(savedPayment);

      const result = await service.create({
        userId,
        createRegularPaymentDto: createDto,
      });

      expect(result).toEqual(savedPayment);
      expect(mockRegularPaymentRepository.save).toHaveBeenCalledWith({
        user_id: userId,
        amount: createDto.amount,
        cadence: createDto.cadence,
        currency: createDto.currency,
        name: createDto.name,
        type: createDto.type,
        startDate: new Date('2024-01-15'),
        imageUrl: createDto.imageUrl,
        category: undefined,
      });
    });

    it('should create a new regular payment with category', async () => {
      const userId = 'user-123';
      const createDto: CreateRegularPaymentDto = {
        name: 'Rent',
        amount: 1200,
        currency: 'GBP',
        type: RecurringPaymentType.REGULAR_PAYMENT,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: '2024-01-01',
        categoryId: 'category-1',
      };

      const mockCategory: Partial<Category> = {
        id: 'category-1',
        user_id: userId,
        name: 'Housing',
      };

      const savedPayment: Partial<RegularPayment> = {
        id: 'payment-1',
        user_id: userId,
        ...createDto,
        startDate: new Date('2024-01-01'),
      };

      mockCategoryRepository.findOne.mockResolvedValue(mockCategory);
      mockRegularPaymentRepository.save.mockResolvedValue(savedPayment);

      const result = await service.create({
        userId,
        createRegularPaymentDto: createDto,
      });

      expect(result).toEqual(savedPayment);
      expect(mockCategoryRepository.findOne).toHaveBeenCalledWith({
        where: {
          user_id: userId,
          id: 'category-1',
        },
      });
      expect(mockRegularPaymentRepository.save).toHaveBeenCalledWith({
        user_id: userId,
        amount: createDto.amount,
        cadence: createDto.cadence,
        currency: createDto.currency,
        name: createDto.name,
        type: createDto.type,
        startDate: new Date('2024-01-01'),
        imageUrl: createDto.imageUrl,
        category: { id: 'category-1' },
      });
    });

    it('should throw BadRequestException when creating with invalid category', async () => {
      const userId = 'user-123';
      const createDto: CreateRegularPaymentDto = {
        name: 'Rent',
        amount: 1200,
        currency: 'GBP',
        type: RecurringPaymentType.REGULAR_PAYMENT,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: '2024-01-01',
        categoryId: 'invalid-category',
      };

      mockCategoryRepository.findOne.mockResolvedValue(null);

      await expect(
        service.create({
          userId,
          createRegularPaymentDto: createDto,
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.create({
          userId,
          createRegularPaymentDto: createDto,
        }),
      ).rejects.toThrow('Invalid Category ID: Category not found');

      expect(mockCategoryRepository.findOne).toHaveBeenCalledWith({
        where: {
          user_id: userId,
          id: 'invalid-category',
        },
      });
      expect(mockRegularPaymentRepository.save).not.toHaveBeenCalled();
    });

    it('should create a regular income', async () => {
      const userId = 'user-123';
      const createDto: CreateRegularPaymentDto = {
        name: 'Salary',
        amount: 3000,
        currency: 'GBP',
        type: RecurringPaymentType.REGULAR_INCOME,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: '2024-01-01',
      };

      const savedPayment: Partial<RegularPayment> = {
        id: 'payment-1',
        user_id: userId,
        ...createDto,
        startDate: new Date('2024-01-01'),
      };

      mockRegularPaymentRepository.save.mockResolvedValue(savedPayment);

      const result = await service.create({
        userId,
        createRegularPaymentDto: createDto,
      });

      expect(result).toEqual(savedPayment);
      expect(result.type).toBe(RecurringPaymentType.REGULAR_INCOME);
    });
  });

  describe('findUserRegularPayments', () => {
    it('should return all regular payments for a user', async () => {
      const userId = 'user-123';
      const mockPayments: Partial<RegularPayment>[] = [
        {
          id: 'payment-1',
          user_id: userId,
          name: 'Netflix',
          amount: 12.99,
          currency: 'GBP',
          type: RecurringPaymentType.SUBSCRIPTION,
          cadence: RecurrenceCadence.MONTHLY,
          startDate: new Date('2024-01-15'),
        },
        {
          id: 'payment-2',
          user_id: userId,
          name: 'Spotify',
          amount: 9.99,
          currency: 'GBP',
          type: RecurringPaymentType.SUBSCRIPTION,
          cadence: RecurrenceCadence.MONTHLY,
          startDate: new Date('2024-01-10'),
        },
      ];

      mockRegularPaymentRepository.find.mockResolvedValue(mockPayments);

      const result = await service.findUserRegularPayments(userId);

      expect(result).toEqual(mockPayments);
      expect(mockRegularPaymentRepository.find).toHaveBeenCalledWith({
        where: { user_id: userId },
        relations: {
          category: true,
        },
      });
    });

    it('should return empty array when user has no regular payments', async () => {
      const userId = 'user-123';
      mockRegularPaymentRepository.find.mockResolvedValue([]);

      const result = await service.findUserRegularPayments(userId);

      expect(result).toEqual([]);
    });
  });

  describe('findUserRegularPayment', () => {
    it('should return a specific regular payment', async () => {
      const userId = 'user-123';
      const paymentId = 'payment-1';
      const mockPayment: Partial<RegularPayment> = {
        id: paymentId,
        user_id: userId,
        name: 'Netflix',
        amount: 12.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: new Date('2024-01-15'),
      };

      mockRegularPaymentRepository.findOne.mockResolvedValue(mockPayment);

      const result = await service.findUserRegularPayment({
        userId,
        id: paymentId,
      });

      expect(result).toEqual(mockPayment);
      expect(mockRegularPaymentRepository.findOne).toHaveBeenCalledWith({
        where: { user_id: userId, id: paymentId },
        relations: {
          category: true,
        },
      });
    });

    it('should throw NotFoundException when payment does not exist', async () => {
      const userId = 'user-123';
      const paymentId = 'non-existent';

      mockRegularPaymentRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findUserRegularPayment({ userId, id: paymentId }),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.findUserRegularPayment({ userId, id: paymentId }),
      ).rejects.toThrow('Regular payment not found');
    });
  });

  describe('update', () => {
    it('clears optional fields with null and keeps them when omitted', async () => {
      const entity = {
        id: 'payment-1',
        user_id: 'user-123',
        categoryId: 'category-1',
        startDate: new Date('2024-01-31'),
        amount: 10,
      };
      mockRegularPaymentRepository.findOne.mockResolvedValue(entity);
      await service.update({
        userId: 'user-123',
        id: 'payment-1',
        dto: { startDate: null, categoryId: null },
      });
      expect(mockRegularPaymentRepository.save).toHaveBeenLastCalledWith(
        expect.objectContaining({ startDate: null, categoryId: null }),
      );
      expect(mockCategoryRepository.findOne).not.toHaveBeenCalled();
      expect(mockRegularPaymentRepository.findOne).toHaveBeenLastCalledWith({
        where: { user_id: 'user-123', id: 'payment-1' },
      });
      await service.update({
        userId: 'user-123',
        id: 'payment-1',
        dto: { name: 'New name' },
      });
      expect(mockRegularPaymentRepository.save).toHaveBeenLastCalledWith(
        expect.objectContaining({
          startDate: entity.startDate,
          categoryId: 'category-1',
        }),
      );
    });
    it('leaves the account alone unless it is sent', async () => {
      const entity = { id: 'payment-1', accountId: 'account-1', amount: 10 };
      mockRegularPaymentRepository.findOne.mockResolvedValue(entity);
      mockRegularPaymentRepository.save.mockImplementationOnce(
        (value: object) => Promise.resolve(value),
      );
      const updated = await service.update({
        userId: 'user-123',
        id: 'payment-1',
        dto: { name: 'HD' },
      });
      expect(
        mockRegularPaymentRepository.save.mock.lastCall![0].accountId,
      ).toBeUndefined();
      expect(updated).toMatchObject({ name: 'HD', accountId: 'account-1' });
    });

    it('answers 400 when the account is deleted before the save', async () => {
      mockRegularPaymentRepository.findOne.mockResolvedValue({
        id: 'payment-1',
      });
      mockAccountRepository.exists.mockResolvedValue(true);
      mockRegularPaymentRepository.save.mockRejectedValueOnce(
        new QueryFailedError(
          'UPDATE regular_payments',
          [],
          Object.assign(new Error('foreign key violation'), { code: '23503' }),
        ),
      );
      await expect(
        service.update({
          userId: 'user-123',
          id: 'payment-1',
          dto: { accountId: 'account-1' },
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should update a regular payment', async () => {
      const userId = 'user-123';
      const paymentId = 'payment-1';
      const updateDto: UpdateRegularPaymentDto = {
        name: 'Netflix Premium',
        amount: 15.99,
      };

      const existingPayment: Partial<RegularPayment> = {
        id: paymentId,
        user_id: userId,
        name: 'Netflix',
        amount: 12.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: new Date('2024-01-15'),
      };

      const updatedPayment: Partial<RegularPayment> = {
        ...existingPayment,
        name: 'Netflix Premium',
        amount: 15.99,
      };

      mockRegularPaymentRepository.findOne.mockResolvedValue(existingPayment);
      mockRegularPaymentRepository.save.mockResolvedValue(updatedPayment);

      const result = await service.update({
        userId,
        id: paymentId,
        dto: updateDto,
      });

      expect(result).toEqual(updatedPayment);
      expect(mockRegularPaymentRepository.findOne).toHaveBeenCalledWith({
        where: { user_id: userId, id: paymentId },
      });
    });

    it('should throw NotFoundException when payment does not exist', async () => {
      const userId = 'user-123';
      const paymentId = 'non-existent';
      const updateDto: UpdateRegularPaymentDto = {
        name: 'Updated Name',
      };

      mockRegularPaymentRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update({ userId, id: paymentId, dto: updateDto }),
      ).rejects.toThrow(NotFoundException);

      await expect(
        service.update({ userId, id: paymentId, dto: updateDto }),
      ).rejects.toThrow('Regular payment not found');
    });

    it('should update category when categoryId is provided', async () => {
      const userId = 'user-123';
      const paymentId = 'payment-1';
      const updateDto: UpdateRegularPaymentDto = {
        categoryId: 'category-2',
      };

      const existingPayment: Partial<RegularPayment> = {
        id: paymentId,
        user_id: userId,
        name: 'Netflix',
        amount: 12.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: new Date('2024-01-15'),
        categoryId: 'category-1',
      };

      const mockCategory: Partial<Category> = {
        id: 'category-2',
        user_id: userId,
        name: 'Entertainment',
      };

      const updatedPayment: Partial<RegularPayment> = {
        ...existingPayment,
        categoryId: 'category-2',
      };

      mockRegularPaymentRepository.findOne.mockResolvedValue(existingPayment);
      mockCategoryRepository.findOne.mockResolvedValue(mockCategory);
      mockRegularPaymentRepository.save.mockResolvedValue(updatedPayment);

      const result = await service.update({
        userId,
        id: paymentId,
        dto: updateDto,
      });

      expect(result.categoryId).toBe('category-2');
      expect(mockCategoryRepository.findOne).toHaveBeenCalledWith({
        where: {
          user_id: userId,
          id: 'category-2',
        },
      });
    });

    it('should throw BadRequestException when category does not exist', async () => {
      const userId = 'user-123';
      const paymentId = 'payment-1';
      const updateDto: UpdateRegularPaymentDto = {
        categoryId: 'invalid-category',
      };

      const existingPayment: Partial<RegularPayment> = {
        id: paymentId,
        user_id: userId,
        name: 'Netflix',
        amount: 12.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: new Date('2024-01-15'),
        categoryId: 'category-1',
      };

      mockRegularPaymentRepository.findOne.mockResolvedValue(existingPayment);
      mockCategoryRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update({ userId, id: paymentId, dto: updateDto }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.update({ userId, id: paymentId, dto: updateDto }),
      ).rejects.toThrow('Invalid Category ID: Category not found');
    });

    it('should not validate category when categoryId is not changed', async () => {
      const userId = 'user-123';
      const paymentId = 'payment-1';
      const updateDto: UpdateRegularPaymentDto = {
        name: 'Netflix Premium',
        categoryId: 'category-1', // Same as existing
      };

      const existingPayment: Partial<RegularPayment> = {
        id: paymentId,
        user_id: userId,
        name: 'Netflix',
        amount: 12.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: new Date('2024-01-15'),
        categoryId: 'category-1',
      };

      const updatedPayment: Partial<RegularPayment> = {
        ...existingPayment,
        name: 'Netflix Premium',
      };

      mockRegularPaymentRepository.findOne.mockResolvedValue(existingPayment);
      mockRegularPaymentRepository.save.mockResolvedValue(updatedPayment);

      const result = await service.update({
        userId,
        id: paymentId,
        dto: updateDto,
      });

      expect(result.name).toBe('Netflix Premium');
      expect(mockCategoryRepository.findOne).not.toHaveBeenCalled();
    });

    it('should update multiple fields at once', async () => {
      const userId = 'user-123';
      const paymentId = 'payment-1';
      const updateDto: UpdateRegularPaymentDto = {
        name: 'Netflix Premium',
        amount: 19.99,
        currency: 'GBP',
        cadence: RecurrenceCadence.YEARLY,
      };

      const existingPayment: Partial<RegularPayment> = {
        id: paymentId,
        user_id: userId,
        name: 'Netflix',
        amount: 12.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: new Date('2024-01-15'),
      };

      const updatedPayment: Partial<RegularPayment> = {
        id: paymentId,
        user_id: userId,
        name: 'Netflix Premium',
        amount: 19.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.YEARLY,
        startDate: new Date('2024-01-15'),
      };

      mockRegularPaymentRepository.findOne.mockResolvedValue(existingPayment);
      mockRegularPaymentRepository.save.mockResolvedValue(updatedPayment);

      const result = await service.update({
        userId,
        id: paymentId,
        dto: updateDto,
      });

      expect(result.name).toBe('Netflix Premium');
      expect(result.amount).toBe(19.99);
      expect(result.currency).toBe('GBP');
      expect(result.cadence).toBe(RecurrenceCadence.YEARLY);
    });
  });

  describe('remove', () => {
    it('should remove a regular payment', async () => {
      const userId = 'user-123';
      const paymentId = 'payment-1';
      const mockPayment: Partial<RegularPayment> = {
        id: paymentId,
        user_id: userId,
        name: 'Netflix',
        amount: 12.99,
        currency: 'GBP',
        type: RecurringPaymentType.SUBSCRIPTION,
        cadence: RecurrenceCadence.MONTHLY,
        startDate: new Date('2024-01-15'),
      };

      mockRegularPaymentRepository.findOne.mockResolvedValue(mockPayment);
      mockRegularPaymentRepository.remove.mockResolvedValue(mockPayment);

      const result = await service.remove({ userId, id: paymentId });

      expect(result).toEqual(mockPayment);
      expect(mockRegularPaymentRepository.remove).toHaveBeenCalledWith(
        mockPayment,
      );
    });

    it('should throw NotFoundException when payment does not exist', async () => {
      const userId = 'user-123';
      const paymentId = 'non-existent';

      mockRegularPaymentRepository.findOne.mockResolvedValue(null);

      await expect(service.remove({ userId, id: paymentId })).rejects.toThrow(
        NotFoundException,
      );

      await expect(service.remove({ userId, id: paymentId })).rejects.toThrow(
        'Regular payment not found',
      );
    });
  });
});
