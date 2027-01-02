import { Test, TestingModule } from '@nestjs/testing';
import { SavingGoalsService } from './saving-goals.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SavingGoal } from './entities/saving-goal.entity';
import { Account } from 'src/features/accounts/entities/account.entity';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Any } from 'typeorm';

describe('SavingGoalsService', () => {
  let service: SavingGoalsService;

  const transaction = vi.fn();
  const mockSavingGoalRepository = {
    manager: { transaction },
    create: vi.fn(),
    save: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    merge: vi.fn(),
    remove: vi.fn(),
  };

  const mockAccountRepository = { find: vi.fn() };

  /** The accounts of the user, found by the ids of a request. */
  const owns = (accounts: Record<string, string>) =>
    mockAccountRepository.find.mockResolvedValue(
      Object.entries(accounts).map(([id, currency]) => ({ id, currency })),
    );
  const ownedQuery = (ids: string[]) => ({
    order: { id: 'ASC' },
    lock: { mode: 'pessimistic_read' },
    select: { id: true, currency: true },
    where: { id: Any(ids), user_id: 'user-123' },
  });

  beforeEach(async () => {
    transaction.mockImplementation((run) =>
      run({
        getRepository: (entity: unknown) =>
          entity === Account ? mockAccountRepository : mockSavingGoalRepository,
      }),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SavingGoalsService,
        {
          provide: getRepositoryToken(SavingGoal),
          useValue: mockSavingGoalRepository,
        },
        {
          provide: getRepositoryToken(Account),
          useValue: mockAccountRepository,
        },
      ],
    }).compile();

    service = module.get<SavingGoalsService>(SavingGoalsService);

    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findUserAccounts', () => {
    it("only reads the user's own accounts", async () => {
      const accounts = [{ id: 'account-1' }];
      mockAccountRepository.find.mockResolvedValue(accounts);

      await expect(service.findUserAccounts('user-123')).resolves.toBe(
        accounts,
      );
      expect(mockAccountRepository.find).toHaveBeenCalledWith({
        where: { user_id: 'user-123' },
        order: { created_at: 'ASC', id: 'ASC' },
      });
    });
  });

  describe('create', () => {
    it('should create a new saving goal', async () => {
      const createData = {
        userId: 'user-123',
        request: {
          name: 'Vacation',
          description: 'Summer vacation fund',
          targetAmount: 5000,
          targetDate: new Date('2025-06-01').toDateString(),
          accounts: ['account-1'],
          priority: 1,
        },
      };

      const mockGoal: Partial<SavingGoal> = {
        id: 'goal-1',
        userId: createData.userId,
        name: createData.request.name,
        description: createData.request.description,
        target_amount: createData.request.targetAmount,
      };

      owns({ 'account-1': 'GBP' });
      mockSavingGoalRepository.create.mockReturnValue(mockGoal);
      mockSavingGoalRepository.save.mockResolvedValue(mockGoal);

      const result = await service.create(createData);

      expect(result).toEqual(mockGoal);
      expect(mockSavingGoalRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ accounts: ['account-1'], currency: 'GBP' }),
      );
      expect(mockSavingGoalRepository.save).toHaveBeenCalledWith(mockGoal);
      expect(mockAccountRepository.find).toHaveBeenCalledExactlyOnceWith(
        ownedQuery(['account-1']),
      );
    });

    it.each([
      ['only', ['not-mine'], {}],
      ['also', ['mine', 'not-mine'], { mine: 'GBP' }],
    ])(
      "should save nothing with %s an account that isn't the user's",
      async (_name, accounts, owned) => {
        owns(owned);

        await expect(
          service.create({
            userId: 'user-123',
            request: { name: 'Vacation', targetAmount: 5000, accounts },
          }),
        ).rejects.toThrow(new BadRequestException('Account not found'));

        expect(mockSavingGoalRepository.save).not.toHaveBeenCalled();
      },
    );

    it('should link an account sent twice, in either case, once', async () => {
      owns({ 'ab-1': 'GBP' });

      await service.create({
        userId: 'user-123',
        request: { name: 'Trip', targetAmount: 1, accounts: ['AB-1', 'ab-1'] },
      });

      expect(mockSavingGoalRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ accounts: ['ab-1'] }),
      );
    });

    it('should save the currency of the accounts, or the one sent', async () => {
      const create = (currency?: string) =>
        service.create({
          userId: 'user-123',
          request: { name: 'Trip', targetAmount: 1, accounts: ['a'], currency },
        });
      owns({ a: 'eur' });
      await create();
      await create('EUR');

      expect(
        mockSavingGoalRepository.create.mock.calls.map(
          ([goal]) => goal.currency,
        ),
      ).toEqual(['EUR', 'EUR']);
    });

    it.each([
      ['in different currencies', undefined, { a: 'GBP', b: 'EUR' }],
      ["not in the goal's currency", 'USD', { a: 'GBP', b: 'GBP' }],
    ])('should save nothing with accounts %s', async (_name, currency, own) => {
      owns(own);

      await expect(
        service.create({
          userId: 'user-123',
          request: {
            name: 'Trip',
            targetAmount: 1,
            accounts: ['a', 'b'],
            currency,
          },
        }),
      ).rejects.toThrow("The linked accounts must use the goal's currency");
      expect(mockSavingGoalRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findAllUserSavingGoals', () => {
    it('should return all saving goals for a user', async () => {
      const userId = 'user-123';
      const mockGoals: Partial<SavingGoal>[] = [
        {
          id: 'goal-1',
          userId: userId,
          name: 'Vacation',
          target_amount: 5000,
        },
        {
          id: 'goal-2',
          userId: userId,
          name: 'Emergency Fund',
          target_amount: 10000,
        },
      ];

      mockSavingGoalRepository.find.mockResolvedValue(mockGoals);

      const result = await service.findAllUserSavingGoals({ userId });

      expect(result).toEqual(mockGoals);
      expect(mockSavingGoalRepository.find).toHaveBeenCalledWith({
        where: { userId },
      });
    });

    it('should return empty array when no goals exist', async () => {
      const userId = 'user-123';

      mockSavingGoalRepository.find.mockResolvedValue([]);

      const result = await service.findAllUserSavingGoals({ userId });

      expect(result).toEqual([]);
    });
  });

  describe('findByIdForUser', () => {
    it('should return a specific saving goal', async () => {
      const goalId = 'goal-1';
      const userId = 'user-123';
      const mockGoal: Partial<SavingGoal> = {
        id: goalId,
        userId: userId,
        name: 'Vacation',
        target_amount: 5000,
      };

      mockSavingGoalRepository.findOne.mockResolvedValue(mockGoal);

      const result = await service.findByIdForUser({ id: goalId, userId });

      expect(result).toEqual(mockGoal);
      expect(mockSavingGoalRepository.findOne).toHaveBeenCalledWith({
        where: { id: goalId, userId: userId },
      });
    });

    it('should throw NotFoundException when goal not found', async () => {
      const goalId = 'non-existent';
      const userId = 'user-123';

      mockSavingGoalRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findByIdForUser({ id: goalId, userId }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findById', () => {
    it('should return a saving goal by id', async () => {
      const goalId = 'goal-1';
      const mockGoal: Partial<SavingGoal> = {
        id: goalId,
        name: 'Vacation',
      };

      mockSavingGoalRepository.findOne.mockResolvedValue(mockGoal);

      const result = await service.findById(goalId);

      expect(result).toEqual(mockGoal);
      expect(mockSavingGoalRepository.findOne).toHaveBeenCalledWith({
        where: { id: goalId },
      });
    });

    it('should throw NotFoundException when goal not found', async () => {
      const goalId = 'non-existent';

      mockSavingGoalRepository.findOne.mockResolvedValue(null);

      await expect(service.findById(goalId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a saving goal', async () => {
      const updateData = {
        userId: 'user-123',
        savingGoalId: 'goal-1',
        request: {
          name: 'Updated Vacation',
          targetAmount: 6000,
        },
      };

      const existingGoal: Partial<SavingGoal> = {
        id: updateData.savingGoalId,
        userId: updateData.userId,
        name: 'Vacation',
        target_amount: 5000,
      };

      mockSavingGoalRepository.findOne.mockResolvedValue(existingGoal);
      mockSavingGoalRepository.merge.mockImplementation(Object.assign);
      mockSavingGoalRepository.save.mockImplementation((goal) => goal);

      const result = await service.update(updateData);

      expect(result).toEqual({
        id: 'goal-1',
        userId: 'user-123',
        name: 'Updated Vacation',
        target_amount: 6000,
      });
      expect(transaction).toHaveBeenCalledOnce();
      expect(mockSavingGoalRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'goal-1', userId: 'user-123' },
        lock: { mode: 'pessimistic_write' },
      });
      expect(mockSavingGoalRepository.save).toHaveBeenCalledWith(result);
      expect(mockAccountRepository.find).not.toHaveBeenCalled();
    });

    it("should link other accounts of the user's", async () => {
      mockSavingGoalRepository.findOne.mockResolvedValue({
        id: 'goal-1',
        accounts: ['account-1', 'account-2'],
        currency: 'GBP',
      });
      owns({ 'account-3': 'GBP' });
      mockSavingGoalRepository.save.mockImplementation((goal) => goal);

      await expect(
        service.update({
          userId: 'user-123',
          savingGoalId: 'goal-1',
          request: { accounts: ['account-3'] },
        }),
      ).resolves.toMatchObject({ accounts: ['account-3'] });
      expect(mockAccountRepository.find).toHaveBeenCalledExactlyOnceWith(
        ownedQuery(['account-3']),
      );
    });

    describe('currency', () => {
      const update = (
        goal: Partial<SavingGoal>,
        request: Parameters<typeof service.update>[0]['request'],
      ) => {
        mockSavingGoalRepository.findOne.mockResolvedValue(goal);
        mockSavingGoalRepository.save.mockImplementation((saved) => saved);
        return service.update({
          userId: 'user-123',
          savingGoalId: 'goal-1',
          request,
        });
      };
      const error = "The linked accounts must use the goal's currency";

      it('changes with the accounts', async () => {
        owns({ b: 'EUR' });
        await expect(
          update(
            { accounts: ['a'], currency: 'GBP' },
            { accounts: ['b'], currency: 'EUR' },
          ),
        ).resolves.toEqual({ accounts: ['b'], currency: 'EUR' });
      });

      it.each([
        ['accounts in another one', { accounts: ['b'] }],
        ['one that its accounts do not use', { currency: 'USD' }],
      ])('refuses %s, and saves nothing', async (_name, request) => {
        owns({ b: 'EUR' });
        await expect(
          update({ accounts: ['a'], currency: 'GBP' }, request),
        ).rejects.toThrow(error);
        expect(mockSavingGoalRepository.save).not.toHaveBeenCalled();
      });

      it('lets a goal without accounts change it', async () => {
        owns({});
        await expect(
          update({ accounts: [], currency: 'GBP' }, { currency: 'EUR' }),
        ).resolves.toEqual({ accounts: [], currency: 'EUR' });
      });

      it('lets an older goal keep its mixed accounts', async () => {
        owns({ a: 'GBP', b: 'EUR' });
        const goal = { accounts: ['a', 'b'], currency: 'GBP' };
        await expect(
          update(goal, { accounts: ['B', 'a'], currency: 'GBP' }),
        ).resolves.toMatchObject({ currency: 'GBP' });
        await expect(update(goal, { currency: 'EUR' })).rejects.toThrow(error);
      });

      it('lets an older goal drop a deleted account', async () => {
        owns({ a: 'GBP', b: 'EUR' });
        await expect(
          update(
            { accounts: ['a', 'b', 'deleted'], currency: 'GBP' },
            { accounts: ['a', 'b'] },
          ),
        ).resolves.toEqual({ accounts: ['a', 'b'], currency: 'GBP' });
      });
    });

    it("should change nothing with an account that isn't the user's", async () => {
      const goal = { id: 'goal-1', name: 'Vacation', accounts: ['mine'] };
      mockSavingGoalRepository.findOne.mockResolvedValue(goal);
      owns({ mine: 'GBP' });

      await expect(
        service.update({
          userId: 'user-123',
          savingGoalId: 'goal-1',
          request: { name: 'Trip', accounts: ['mine', 'not-mine'] },
        }),
      ).rejects.toThrow(new BadRequestException('Account not found'));

      expect(goal).toEqual({
        id: 'goal-1',
        name: 'Vacation',
        accounts: ['mine'],
      });
      expect(mockSavingGoalRepository.save).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when goal not found', async () => {
      const updateData = {
        userId: 'user-123',
        savingGoalId: 'non-existent',
        request: {
          name: 'Updated',
        },
      };

      mockSavingGoalRepository.findOne.mockResolvedValue(null);

      await expect(service.update(updateData)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should remove a saving goal', async () => {
      const removeData = {
        userId: 'user-123',
        id: 'goal-1',
      };

      const mockGoal: Partial<SavingGoal> = {
        id: removeData.id,
        userId: removeData.userId,
        name: 'Vacation',
      };

      mockSavingGoalRepository.findOne.mockResolvedValue(mockGoal);
      mockSavingGoalRepository.remove.mockResolvedValue(mockGoal);

      const result = await service.remove(removeData);

      expect(result).toEqual(mockGoal);
      expect(mockSavingGoalRepository.remove).toHaveBeenCalledWith(mockGoal);
    });

    it('should throw NotFoundException when goal not found', async () => {
      const removeData = {
        userId: 'user-123',
        id: 'non-existent',
      };

      mockSavingGoalRepository.findOne.mockResolvedValue(null);

      await expect(service.remove(removeData)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
