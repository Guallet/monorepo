/* oxlint-disable typescript/no-explicit-any */
/* oxlint-disable typescript/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { RulesService } from './rules.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
  CategorizationRule,
  RuleCondition,
} from './entities/categorization-rule.entity';
import { Transaction } from '../transactions/entities/transaction.entity';
import { Category } from '../categories/entities/category.entity';
import { BadRequestException, Logger } from '@nestjs/common';
import { CreateRuleDto } from './dto/create-rule.dto';
import { UpdateRuleDto } from './dto/update-rule.dto';

describe('RulesService', () => {
  let service: RulesService;

  const mockCategoriesRepository = {
    findOneBy: vi.fn().mockResolvedValue({ id: 'category-1' }),
  };
  // Rule writes run in a transaction that takes the user's category lock.
  const mockTransactionManager = {
    query: vi.fn(),
    withRepository: vi.fn(<T>(repository: T) => repository),
  };
  const mockRulesRepository = {
    manager: {
      transaction: vi.fn((operation: (manager: unknown) => unknown) =>
        operation(mockTransactionManager),
      ),
    },
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
    count: vi.fn(),
    createQueryBuilder: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      getRawOne: vi.fn(),
    })),
    update: vi.fn(),
  };

  const mockConditionsRepository = {
    find: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    delete: vi.fn(),
    update: vi.fn(),
  };

  const mockTransactionsRepository = {
    find: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RulesService,
        {
          provide: getRepositoryToken(CategorizationRule),
          useValue: mockRulesRepository,
        },
        {
          provide: getRepositoryToken(RuleCondition),
          useValue: mockConditionsRepository,
        },
        {
          provide: getRepositoryToken(Transaction),
          useValue: mockTransactionsRepository,
        },
        {
          provide: getRepositoryToken(Category),
          useValue: mockCategoriesRepository,
        },
      ],
    }).compile();

    service = module.get<RulesService>(RulesService);

    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw BadRequestException for too many conditions', async () => {
      const tooManyConditions = Array.from({ length: 51 }, (_, i) => ({
        field: 'description',
        operator: 'contains',
        value: `test${i}`,
        order: i,
      }));

      const dto: CreateRuleDto = {
        name: 'Test Rule',
        resultCategoryId: 'category-1',
        conditions: tooManyConditions,
      };

      await expect(service.create({ userId: 'user-1', dto })).rejects.toThrow(
        BadRequestException,
      );

      await expect(service.create({ userId: 'user-1', dto })).rejects.toThrow(
        'Too many conditions. Maximum allowed: 50',
      );
    });

    it('should throw BadRequestException when user already has max rules', async () => {
      // Mock the repository to return MAX_RULES_PER_USER existing rules
      mockRulesRepository.count.mockResolvedValue(1000 as any);

      const dto: CreateRuleDto = {
        name: 'New Rule',
        resultCategoryId: 'category-1',
        conditions: [
          { field: 'description', operator: 'contains', value: 'x', order: 0 },
        ],
      };

      await expect(service.create({ userId: 'user-1', dto })).rejects.toThrow(
        BadRequestException,
      );

      await expect(service.create({ userId: 'user-1', dto })).rejects.toThrow(
        'Too many rules. Maximum allowed: 1000',
      );
    });

    it('names every condition whose pattern can not be used', async () => {
      const matches = (value: string) => ({
        field: 'description',
        operator: 'matches',
        value,
      });
      const dto: CreateRuleDto = {
        name: 'New Rule',
        resultCategoryId: 'cat-1',
        conditions: [matches('uber'), matches('(?=uber)'), matches('A{1001}')],
      };
      const response = {
        statusCode: 400,
        error: 'Bad Request',
        message: [
          'Condition 2 uses a lookahead, which is not supported',
          'Condition 3 repeats something more than 1000 times',
        ],
        patternErrors: [
          { conditionIndex: 1, reason: 'lookahead' },
          { conditionIndex: 2, reason: 'repeat_limit' },
        ],
      };

      await expect(
        service.create({ userId: 'user-1', dto }),
      ).rejects.toMatchObject({ response });
      await expect(
        service.update('user-1', 'rule-1', { conditions: dto.conditions }),
      ).rejects.toMatchObject({ response });
      expect(mockRulesRepository.save).not.toHaveBeenCalled();
    });

    it('does not read other operators as a pattern', async () => {
      mockRulesRepository.count.mockResolvedValue(0);
      mockCategoriesRepository.findOneBy.mockResolvedValueOnce(null);
      const dto: CreateRuleDto = {
        name: 'New Rule',
        resultCategoryId: 'cat-1',
        conditions: [
          { field: 'description', operator: 'contains', value: '[card' },
        ],
      };

      // It gets past the conditions, to the category check.
      await expect(service.create({ userId: 'user-1', dto })).rejects.toThrow(
        'Category not found',
      );
    });

    it('validates the category while holding the category lock', async () => {
      mockRulesRepository.count.mockResolvedValue(0);
      mockCategoriesRepository.findOneBy.mockResolvedValueOnce(null);
      const dto: CreateRuleDto = {
        name: 'New Rule',
        resultCategoryId: 'deleted-category',
        conditions: [
          { field: 'description', operator: 'contains', value: 'x', order: 0 },
        ],
      };

      await expect(service.create({ userId: 'user-1', dto })).rejects.toThrow(
        'Category not found',
      );
      expect(mockTransactionManager.query).toHaveBeenCalledWith(
        'SELECT pg_advisory_xact_lock(hashtext($1))',
        ['categories:user-1'],
      );
      expect(mockRulesRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should throw BadRequestException for too many conditions in update', async () => {
      const tooManyConditions = Array.from({ length: 51 }, (_, i) => ({
        field: 'description',
        operator: 'contains',
        value: `test${i}`,
        order: i,
      }));

      const dto: UpdateRuleDto = {
        conditions: tooManyConditions,
      };

      // Mock findOne to return an existing rule
      mockRulesRepository.findOne.mockResolvedValue({
        id: 'rule-1',
        userId: 'user-1',
        name: 'Existing Rule',
        resultCategoryId: 'category-1',
        conditions: [],
      });

      await expect(service.update('user-1', 'rule-1', dto)).rejects.toThrow(
        BadRequestException,
      );

      await expect(service.update('user-1', 'rule-1', dto)).rejects.toThrow(
        'Too many conditions. Maximum allowed: 50',
      );
    });
  });

  describe('reorderRules', () => {
    it('should throw BadRequestException for too many rule IDs', async () => {
      const tooManyRuleIds = Array.from(
        { length: 1001 },
        (_, i) => `rule-${i}`,
      );

      await expect(
        service.reorderRules('user-1', tooManyRuleIds),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.reorderRules('user-1', tooManyRuleIds),
      ).rejects.toThrow('Too many rules. Maximum allowed: 1000');
    });

    it('should throw BadRequestException for non-array input', async () => {
      await expect(service.reorderRules('user-1', null as any)).rejects.toThrow(
        BadRequestException,
      );

      await expect(
        service.reorderRules('user-1', 'not an array' as any),
      ).rejects.toThrow('Too many rules. Maximum allowed: 1000');
    });
  });

  describe('reorderConditions', () => {
    it('should throw BadRequestException for too many condition IDs', async () => {
      const tooManyConditionIds = Array.from(
        { length: 51 },
        (_, i) => `cond-${i}`,
      );

      // Mock findOne to avoid NotFoundException
      mockRulesRepository.findOne.mockResolvedValue({
        id: 'rule-1',
        userId: 'user-1',
      });

      await expect(
        service.reorderConditions('user-1', 'rule-1', tooManyConditionIds),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.reorderConditions('user-1', 'rule-1', tooManyConditionIds),
      ).rejects.toThrow('Too many conditions. Maximum allowed: 50');
    });

    it('getLimits should return constants and messages', () => {
      const limits = service.getLimits();
      expect(limits).toHaveProperty('maxConditionsPerRule');
      expect(limits).toHaveProperty('maxRulesPerUser');
      expect(limits).toHaveProperty('tooManyConditionsMessage');
      expect(limits).toHaveProperty('tooManyRulesMessage');
      expect(limits.maxConditionsPerRule).toBeGreaterThan(0);
      expect(limits.maxRulesPerUser).toBeGreaterThan(0);
      expect(typeof limits.tooManyConditionsMessage).toBe('string');
      expect(typeof limits.tooManyRulesMessage).toBe('string');
    });

    it('should throw BadRequestException for non-array input', async () => {
      // Mock findOne to avoid NotFoundException
      mockRulesRepository.findOne.mockResolvedValue({
        id: 'rule-1',
        userId: 'user-1',
      });

      await expect(
        service.reorderConditions('user-1', 'rule-1', null as any),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.reorderConditions('user-1', 'rule-1', 'not an array' as never),
      ).rejects.toThrow('Too many conditions. Maximum allowed: 50');
    });
  });

  describe('evaluateTransactions', () => {
    it('skips a malformed rule and still applies the next matching rule', async () => {
      const rule = (
        id: string,
        order: number,
        condition: { field: string; operator: string; value: string },
      ) => ({
        id,
        userId: 'user-1',
        name: id,
        conditionLogic: 'and',
        resultCategoryId: `category-${id}`,
        order,
        isActive: true,
        conditions: [{ id: `${id}-c`, order: 0, ...condition }],
      });
      // "contains" is not a valid amount operator, so evaluation throws.
      mockRulesRepository.find.mockResolvedValue([
        rule('broken', 0, {
          field: 'amount',
          operator: 'contains',
          value: '1',
        }),
        rule('coffee', 1, {
          field: 'description',
          operator: 'contains',
          value: 'COFFEE',
        }),
      ]);
      const warn = vi
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);

      const results = await service.evaluateTransactions({
        userId: 'user-1',
        transactions: [
          { id: 't1', description: 'COFFEE SHOP', amount: 1 },
          { id: 't2', description: 'COFFEE AGAIN', amount: 1 },
        ] as unknown as Transaction[],
      });

      expect(results).toEqual([
        { categoryId: 'category-coffee', matchedRuleId: 'coffee' },
        { categoryId: 'category-coffee', matchedRuleId: 'coffee' },
      ]);
      // The broken rule is skipped for the second transaction, not retried.
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('broken');
      warn.mockRestore();
    });
  });
});
