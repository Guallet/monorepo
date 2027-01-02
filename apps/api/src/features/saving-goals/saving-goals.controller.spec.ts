import { Test, TestingModule } from '@nestjs/testing';
import { SavingGoalsController } from './saving-goals.controller';
import { SavingGoalsService } from './saving-goals.service';
import { UserPrincipal } from 'src/auth/user-principal';
import { SavingGoal } from './entities/saving-goal.entity';

describe('SavingGoalsController', () => {
  let controller: SavingGoalsController;

  const mockSavingGoalsService = {
    create: vi.fn(),
    findAllUserSavingGoals: vi.fn(),
    findByIdForUser: vi.fn(),
    findUserAccounts: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  };

  const mockUser: UserPrincipal = new UserPrincipal(
    'user-123',
    'test@example.com',
    [],
  );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SavingGoalsController],
      providers: [
        {
          provide: SavingGoalsService,
          useValue: mockSavingGoalsService,
        },
      ],
    }).compile();

    controller = module.get<SavingGoalsController>(SavingGoalsController);

    // Clear all mocks before each test
    vi.clearAllMocks();
    mockSavingGoalsService.findUserAccounts.mockResolvedValue([
      { id: 'account-1', balance: '1250.00', currency: 'GBP' },
    ]);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create a new saving goal', async () => {
      const createDto = {
        name: 'Vacation',
        description: 'Summer vacation fund',
        targetAmount: 5000,
        targetDate: new Date('2025-06-01').toISOString(),
        accounts: ['account-1'],
        priority: 1,
      };

      const mockGoal: Partial<SavingGoal> = {
        id: 'goal-1',
        userId: mockUser.id,
        name: createDto.name,
        description: createDto.description,
        currency: 'GBP',
        target_amount: createDto.targetAmount,
        target_date: new Date(createDto.targetDate),
        accounts: createDto.accounts,
      };

      mockSavingGoalsService.create.mockResolvedValue(mockGoal);

      const result = await controller.create(mockUser, createDto);

      expect(result).toBeDefined();
      expect(result.id).toBe('goal-1');
      expect(result.name).toBe(createDto.name);
      expect(result.targetAmount).toBe(createDto.targetAmount);
      expect(result.currentAmount).toBe(1250);
      expect(result.progressPercentage).toBe(25);
      expect(result.isCompleted).toBe(false);
      expect(result.remainingAmount).toBe(3750);
      expect(mockSavingGoalsService.create).toHaveBeenCalledWith({
        userId: mockUser.id,
        request: createDto,
      });
    });
  });

  describe('findAll', () => {
    it('should return all user saving goals', async () => {
      const mockGoals: Partial<SavingGoal>[] = [
        {
          id: 'goal-1',
          userId: mockUser.id,
          name: 'Vacation',
          currency: 'GBP',
          target_amount: 5000,
          accounts: [],
        },
        {
          id: 'goal-2',
          userId: mockUser.id,
          name: 'Emergency Fund',
          currency: 'GBP',
          target_amount: 10000,
          accounts: ['account-1'],
        },
      ];

      mockSavingGoalsService.findAllUserSavingGoals.mockResolvedValue(
        mockGoals,
      );

      const result = await controller.findAll(mockUser);

      expect(result).toBeDefined();
      expect(result.map((goal) => goal.progressPercentage)).toEqual([0, 12.5]);
      expect(
        mockSavingGoalsService.findUserAccounts,
      ).toHaveBeenCalledExactlyOnceWith(mockUser.id);
      expect(
        mockSavingGoalsService.findAllUserSavingGoals,
      ).toHaveBeenCalledWith({
        userId: mockUser.id,
      });
    });

    it('should return empty array when no goals exist', async () => {
      mockSavingGoalsService.findAllUserSavingGoals.mockResolvedValue([]);

      const result = await controller.findAll(mockUser);

      expect(result).toEqual([]);
    });
  });

  describe('findOne', () => {
    it('should return a specific saving goal', async () => {
      const goalId = 'goal-1';
      const mockGoal: Partial<SavingGoal> = {
        id: goalId,
        userId: mockUser.id,
        name: 'Vacation',
        currency: 'GBP',
        target_amount: 5000,
        accounts: [],
      };

      mockSavingGoalsService.findByIdForUser.mockResolvedValue(mockGoal);

      const result = await controller.findOne(mockUser, goalId);

      expect(result).toBeDefined();
      expect(result.id).toBe(goalId);
      expect(result.progressPercentage).toBe(0);
      expect(mockSavingGoalsService.findByIdForUser).toHaveBeenCalledWith({
        id: goalId,
        userId: mockUser.id,
      });
    });
  });

  describe('update', () => {
    it('should update a saving goal', async () => {
      const goalId = 'goal-1';
      const updateDto = {
        name: 'Updated Vacation',
        targetAmount: 6000,
      };

      const mockGoal: Partial<SavingGoal> = {
        id: goalId,
        userId: mockUser.id,
        name: updateDto.name,
        currency: 'GBP',
        target_amount: updateDto.targetAmount,
        accounts: [],
      };

      mockSavingGoalsService.update.mockResolvedValue(mockGoal);

      const result = await controller.update(mockUser, goalId, updateDto);

      expect(result).toBeDefined();
      expect(mockSavingGoalsService.update).toHaveBeenCalledWith({
        userId: mockUser.id,
        savingGoalId: goalId,
        request: updateDto,
      });
    });
  });

  describe('remove', () => {
    it('should delete a saving goal', async () => {
      const goalId = 'goal-1';
      const mockGoal: Partial<SavingGoal> = {
        id: goalId,
        userId: mockUser.id,
        name: 'Vacation',
        currency: 'GBP',
        target_amount: 1000,
        accounts: [],
      };

      mockSavingGoalsService.remove.mockResolvedValue(mockGoal);

      const result = await controller.remove(mockUser, goalId);

      expect(result).toBeDefined();
      expect(mockSavingGoalsService.remove).toHaveBeenCalledWith({
        userId: mockUser.id,
        id: goalId,
      });
    });
  });

  describe.each([
    ['a personal token', { type: 'pat', keyId: 'key-1' }],
    ['an OAuth app', { type: 'oauth', clientId: 'client-1' }],
  ] as const)('with %s', (_name, auth) => {
    const goal: Partial<SavingGoal> = {
      id: 'goal-1',
      name: 'Vacation',
      currency: 'GBP',
      target_amount: 1000,
      target_date: new Date('2020-01-01'),
      accounts: ['account-1'],
    };
    const tokenUser = (...scopes: string[]) =>
      new UserPrincipal('user-123', 'test@example.com', [], {
        ...auth,
        scopes,
      });
    const callAll = async (user: UserPrincipal) => {
      mockSavingGoalsService.create.mockResolvedValue(goal);
      mockSavingGoalsService.findAllUserSavingGoals.mockResolvedValue([goal]);
      mockSavingGoalsService.findByIdForUser.mockResolvedValue(goal);
      mockSavingGoalsService.update.mockResolvedValue(goal);
      mockSavingGoalsService.remove.mockResolvedValue(goal);
      return [
        await controller.create(user, {
          name: 'Vacation',
          targetAmount: 1000,
          accounts: ['account-1'],
        }),
        ...(await controller.findAll(user)),
        await controller.findOne(user, 'goal-1'),
        await controller.update(user, 'goal-1', {}),
        await controller.remove(user, 'goal-1'),
      ];
    };

    it('hides everything that reveals balances without accounts:read', async () => {
      const results = await callAll(tokenUser('budgets:read', 'budgets:write'));

      expect(results).toHaveLength(5);
      for (const result of results) {
        expect(result).toMatchObject({
          id: 'goal-1',
          targetAmount: 1000,
          accounts: ['account-1'],
          currentAmount: null,
          progressPercentage: null,
          isCompleted: null,
          isOverdue: null,
          remainingAmount: null,
        });
      }
      expect(mockSavingGoalsService.findUserAccounts).not.toHaveBeenCalled();
    });

    it('shows progress with accounts:read', async () => {
      const results = await callAll(
        tokenUser('budgets:read', 'budgets:write', 'accounts:read'),
      );

      for (const result of results) {
        expect(result).toMatchObject({
          currentAmount: 1250,
          isCompleted: true,
        });
      }
    });
  });
});
