import { Test, TestingModule } from '@nestjs/testing';
import { AccountsService } from './accounts.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { In } from 'typeorm';
import { Account } from './entities/account.entity';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Transaction } from '../transactions/entities/transaction.entity';
import { AccountType } from './entities/accountType.model';
import { AccountSource } from './entities/accountSource.model';
import { CreateAccountRequest } from './dto/create-account-request.dto';
import { UpdateAccountRequest } from './dto/update-account-request.dto';
import { BankConnection } from '../openbanking/entities/bank-connection.entity';
import { ConnectedAccount } from '../openbanking/entities/connected-account.entity';
import { SavingGoal } from '../saving-goals/entities/saving-goal.entity';
import { User } from '../users/entities/user.entity';
import { InstitutionsService } from '../institutions/institutions.service';

describe('AccountsService', () => {
  let service: AccountsService;

  const mockQuery = vi.fn();
  const mockAccountRepository = {
    find: vi.fn(),
    findOne: vi.fn(),
    save: vi.fn(),
    remove: vi.fn(),
    manager: {
      transaction: (work: (manager: unknown) => Promise<unknown>) =>
        work({
          query: mockQuery,
          getRepository: (entity: unknown) =>
            new Map<unknown, unknown>([
              [Account, mockAccountRepository],
              [Transaction, mockTransactionRepository],
              [ConnectedAccount, mockLinkRepository],
              [BankConnection, mockConnectionRepository],
              [SavingGoal, mockGoalRepository],
              [User, { findOne: vi.fn() }],
            ]).get(entity),
        }),
    },
  };

  const mockTransactionRepository = {
    save: vi.fn(),
    delete: vi.fn(),
  };
  const mockLinkRepository = { find: vi.fn() };
  const mockConnectionRepository = { find: vi.fn() };
  const mockGoalRepository = { find: vi.fn(), save: vi.fn() };
  const mockInstitutionsService = {
    findOne: vi.fn(),
  };

  beforeEach(async () => {
    mockInstitutionsService.findOne.mockImplementation(
      async ({ id }: { id: string }) => ({ id }),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccountsService,
        {
          provide: getRepositoryToken(Account),
          useValue: mockAccountRepository,
        },
        { provide: InstitutionsService, useValue: mockInstitutionsService },
      ],
    }).compile();

    service = module.get<AccountsService>(AccountsService);

    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllUserAccounts', () => {
    it('should return all accounts for a user', async () => {
      const userId = 'user-123';
      const mockAccounts = [
        {
          id: 'account-1',
          user_id: userId,
          name: 'Checking Account',
          balance: 1000,
          currency: 'GBP',
          type: AccountType.CURRENT_ACCOUNT,
          source: AccountSource.MANUAL,
        },
        {
          id: 'account-2',
          user_id: userId,
          name: 'Savings Account',
          balance: 5000,
          currency: 'GBP',
          type: AccountType.SAVINGS,
          source: AccountSource.MANUAL,
        },
      ];

      mockAccountRepository.find.mockResolvedValue(mockAccounts);

      const result = await service.findAllUserAccounts(userId);

      expect(result).toEqual(mockAccounts);
      expect(mockAccountRepository.find).toHaveBeenCalledWith({
        where: { user_id: userId },
        relations: {
          institution: true,
        },
        order: { created_at: 'ASC', id: 'ASC' },
      });
    });

    it('should return empty array when user has no accounts', async () => {
      const userId = 'user-123';
      mockAccountRepository.find.mockResolvedValue([]);

      const result = await service.findAllUserAccounts(userId);

      expect(result).toEqual([]);
    });
  });

  describe('getUserAccount', () => {
    it('should return a specific account for a user', async () => {
      const userId = 'user-123';
      const accountId = 'account-1';
      const mockAccount = {
        id: accountId,
        user_id: userId,
        name: 'Checking Account',
        balance: 1000,
        currency: 'GBP',
        type: AccountType.CURRENT_ACCOUNT,
        source: AccountSource.MANUAL,
      };

      mockAccountRepository.findOne.mockResolvedValue(mockAccount);

      const result = await service.getUserAccount(userId, accountId);

      expect(result).toEqual(mockAccount);
      expect(mockAccountRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: accountId,
          user_id: userId,
        },
        relations: {
          institution: true,
        },
      });
    });

    it('should throw NotFoundException when account does not exist', async () => {
      const userId = 'user-123';
      const accountId = 'non-existent';

      mockAccountRepository.findOne.mockResolvedValue(null);

      await expect(service.getUserAccount(userId, accountId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('should create a new account with default values', async () => {
      const userId = 'user-123';
      const dto: CreateAccountRequest = {
        name: 'New Account',
        type: AccountType.CURRENT_ACCOUNT,
        currency: 'GBP',
      };

      const savedAccount = {
        id: 'account-1',
        user_id: userId,
        name: dto.name,
        balance: 0,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
        source_name: undefined,
      };

      mockAccountRepository.save.mockResolvedValue(savedAccount);

      const result = await service.create({ user_id: userId, dto });

      expect(result).toEqual(savedAccount);
      expect(mockAccountRepository.save).toHaveBeenCalledWith({
        user_id: userId,
        name: dto.name,
        balance: 0,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
        source_name: undefined,
        institutionId: null,
        properties: null,
      });
      expect(mockTransactionRepository.save).not.toHaveBeenCalled();
    });

    it('should create a new account with initial balance', async () => {
      const userId = 'user-123';
      const dto: CreateAccountRequest = {
        name: 'Savings Account',
        type: AccountType.SAVINGS,
        currency: 'GBP',
        initial_balance: 5000,
      };

      const savedAccount = {
        id: 'account-1',
        user_id: userId,
        name: dto.name,
        balance: 5000,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
        source_name: undefined,
      };

      mockAccountRepository.save.mockResolvedValue(savedAccount);

      const result = await service.create({ user_id: userId, dto });

      expect(result).toEqual(savedAccount);
      expect(mockAccountRepository.save).toHaveBeenCalledWith({
        user_id: userId,
        name: dto.name,
        balance: 5000,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
        source_name: undefined,
        institutionId: null,
        properties: null,
      });
      expect(mockTransactionRepository.save).not.toHaveBeenCalled();
    });

    it('should persist the institution id when provided', async () => {
      const userId = 'user-123';
      const dto: CreateAccountRequest = {
        name: 'Institution Account',
        type: AccountType.CURRENT_ACCOUNT,
        currency: 'GBP',
        institution_id: '3f6f0b7d-b3b4-45f9-9b42-8f4f8c9a9f01',
      };

      const savedAccount = {
        id: 'account-1',
        user_id: userId,
        name: dto.name,
        balance: 0,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
        institutionId: dto.institution_id,
      };

      mockAccountRepository.save.mockResolvedValue(savedAccount);

      const result = await service.create({ user_id: userId, dto });

      expect(result).toEqual(savedAccount);
      expect(mockAccountRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          institutionId: dto.institution_id,
        }),
      );
    });

    it('should create initial balance transaction when requested', async () => {
      const userId = 'user-123';
      const dto: CreateAccountRequest = {
        name: 'Savings Account',
        type: AccountType.SAVINGS,
        currency: 'GBP',
        initial_balance: 5000,
        create_balance_transaction: true,
      };

      const savedAccount = {
        id: 'account-1',
        user_id: userId,
        name: dto.name,
        balance: 5000,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
      };

      mockAccountRepository.save.mockResolvedValue(savedAccount);
      mockTransactionRepository.save.mockResolvedValue({
        id: 'transaction-1',
        accountId: savedAccount.id,
        amount: 5000,
      });

      const result = await service.create({ user_id: userId, dto });

      expect(result).toEqual(savedAccount);
      expect(mockTransactionRepository.save).toHaveBeenCalledWith({
        accountId: savedAccount.id,
        amount: 5000,
        currency: savedAccount.currency,
        date: expect.any(Date),
        description: 'Initial balance',
        notes: 'Created during account creation',
      });
    });

    it('should normalize credit card balance to negative', async () => {
      const userId = 'user-123';
      const dto: CreateAccountRequest = {
        name: 'Credit Card',
        type: AccountType.CREDIT_CARD,
        currency: 'GBP',
        initial_balance: 1000,
      };

      const savedAccount = {
        id: 'account-1',
        user_id: userId,
        name: dto.name,
        balance: -1000,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
      };

      mockAccountRepository.save.mockResolvedValue(savedAccount);

      const result = await service.create({ user_id: userId, dto });

      expect(result.balance).toBe(-1000);
      expect(mockAccountRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          balance: -1000,
        }),
      );
    });

    it('should normalize loan balance to negative', async () => {
      const userId = 'user-123';
      const dto: CreateAccountRequest = {
        name: 'Personal Loan',
        type: AccountType.LOAN,
        currency: 'GBP',
        initial_balance: 10000,
      };

      const savedAccount = {
        id: 'account-1',
        user_id: userId,
        name: dto.name,
        balance: -10000,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
      };

      mockAccountRepository.save.mockResolvedValue(savedAccount);

      const result = await service.create({ user_id: userId, dto });

      expect(result.balance).toBe(-10000);
    });

    it('should normalize mortgage balance to negative', async () => {
      const userId = 'user-123';
      const dto: CreateAccountRequest = {
        name: 'Mortgage',
        type: AccountType.MORTGAGE,
        currency: 'GBP',
        initial_balance: 200000,
      };

      const savedAccount = {
        id: 'account-1',
        user_id: userId,
        name: dto.name,
        balance: -200000,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
      };

      mockAccountRepository.save.mockResolvedValue(savedAccount);

      const result = await service.create({ user_id: userId, dto });

      expect(result.balance).toBe(-200000);
    });

    it('should persist account-type specific properties', async () => {
      const userId = 'user-123';
      const dto: CreateAccountRequest = {
        name: 'Mortgage',
        type: AccountType.MORTGAGE,
        currency: 'GBP',
        properties: {
          mortgageAmount: 250000,
          interestRate: 4.2,
          termLength: 30,
        },
      };

      const savedAccount = {
        id: 'account-1',
        user_id: userId,
        name: dto.name,
        balance: 0,
        currency: dto.currency,
        type: dto.type,
        source: AccountSource.UNKNOWN,
        properties: dto.properties,
      };

      mockAccountRepository.save.mockResolvedValue(savedAccount);

      const result = await service.create({ user_id: userId, dto });

      expect(result.properties).toEqual(dto.properties);
      expect(mockAccountRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          properties: dto.properties,
        }),
      );
    });
  });

  describe('update', () => {
    it('should update account details', async () => {
      const userId = 'user-123';
      const accountId = 'account-1';
      const dto: UpdateAccountRequest = {
        name: 'Updated Account',
        currency: 'GBP',
        type: AccountType.SAVINGS,
      };

      const existingAccount = {
        id: accountId,
        user_id: userId,
        name: 'Old Account',
        balance: 1000,
        currency: 'GBP',
        type: AccountType.CURRENT_ACCOUNT,
      };

      const updatedAccount = {
        id: accountId,
        user_id: userId,
        name: dto.name,
        balance: 1000,
        currency: dto.currency,
        type: dto.type,
      };

      mockAccountRepository.findOne.mockResolvedValue(existingAccount);
      mockAccountRepository.save.mockResolvedValue(updatedAccount);

      const result = await service.update({ accountId, dto, userId });

      expect(result).toEqual(updatedAccount);
      expect(mockAccountRepository.save).toHaveBeenCalledWith({
        id: accountId,
        user_id: userId,
        name: dto.name,
        balance: existingAccount.balance,
        currency: dto.currency,
        type: dto.type,
      });
      expect(mockTransactionRepository.save).not.toHaveBeenCalled();
    });

    describe('properties', () => {
      const userId = 'user-123';
      const accountId = 'account-1';
      const storedProperties = {
        accountNumber: '1234',
        interestRate: 19.9,
        creditLimit: 1000,
        cycleDay: 1,
      };
      const existingAccount = {
        id: accountId,
        user_id: userId,
        name: 'Card',
        balance: 0,
        currency: 'GBP',
        type: AccountType.CREDIT_CARD,
        properties: storedProperties,
      };
      const baseDto: UpdateAccountRequest = {
        name: 'Card',
        currency: 'GBP',
        type: AccountType.CREDIT_CARD,
      };

      beforeEach(() => {
        mockAccountRepository.findOne.mockResolvedValue(existingAccount);
        mockAccountRepository.save.mockImplementation((payload: unknown) =>
          Promise.resolve(payload),
        );
      });

      it('saves new properties when provided', async () => {
        const properties = { ...storedProperties, creditLimit: 2500 };
        await service.update({
          accountId,
          dto: { ...baseDto, properties },
          userId,
        });

        expect(mockAccountRepository.save).toHaveBeenCalledWith(
          expect.objectContaining({ properties }),
        );
      });

      it('keeps the stored properties when omitted', async () => {
        await service.update({ accountId, dto: baseDto, userId });

        expect(mockAccountRepository.save).toHaveBeenCalledWith(
          expect.objectContaining({ properties: storedProperties }),
        );
      });

      it('clears the properties when null is sent', async () => {
        await service.update({
          accountId,
          dto: { ...baseDto, properties: null },
          userId,
        });

        expect(mockAccountRepository.save).toHaveBeenCalledWith(
          expect.objectContaining({ properties: null }),
        );
      });
    });

    it.each([
      ['type', { type: AccountType.LOAN }],
      ['currency', { currency: 'EUR' }],
    ])('should keep the %s of a linked mortgage', async (_name, change) => {
      mockAccountRepository.findOne.mockResolvedValue({
        id: 'account-1',
        type: AccountType.MORTGAGE,
        currency: 'GBP',
        propertyId: 'property-1',
      });

      await expect(
        service.update({
          accountId: 'account-1',
          userId: 'user-123',
          dto: {
            name: 'Mortgage',
            type: AccountType.MORTGAGE,
            currency: 'GBP',
            ...change,
          },
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw NotFoundException when account does not exist', async () => {
      const userId = 'user-123';
      const accountId = 'non-existent';
      const dto: UpdateAccountRequest = {
        name: 'Updated Account',
        type: AccountType.CURRENT_ACCOUNT,
        currency: 'GBP',
      };

      mockAccountRepository.findOne.mockResolvedValue(null);

      await expect(service.update({ accountId, dto, userId })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should update balance and create adjustment transaction when requested', async () => {
      const userId = 'user-123';
      const accountId = 'account-1';
      const dto: UpdateAccountRequest = {
        name: 'Account',
        type: AccountType.CURRENT_ACCOUNT,
        currency: 'GBP',
        balance: 2000,
        create_balance_transaction: true,
      };

      const existingAccount = {
        id: accountId,
        user_id: userId,
        name: 'Account',
        balance: 1000,
        currency: 'GBP',
        type: AccountType.CURRENT_ACCOUNT,
      };

      const updatedAccount = {
        ...existingAccount,
        balance: 2000,
      };

      mockAccountRepository.findOne.mockResolvedValue(existingAccount);
      mockAccountRepository.save.mockResolvedValue(updatedAccount);
      mockTransactionRepository.save.mockResolvedValue({
        id: 'transaction-1',
        accountId: accountId,
        amount: 1000,
      });

      const result = await service.update({ accountId, dto, userId });

      expect(result).toEqual(updatedAccount);
      expect(mockTransactionRepository.save).toHaveBeenCalledWith({
        accountId: accountId,
        amount: 1000,
        currency: existingAccount.currency,
        date: expect.any(Date),
        description: 'Manual balance adjustment',
        notes: 'Created due to manual account balance update',
      });
    });

    it('should record a negative adjustment when the balance goes down', async () => {
      const existingAccount = {
        id: 'account-1',
        user_id: 'user-123',
        name: 'Account',
        balance: 1000,
        currency: 'GBP',
        type: AccountType.CURRENT_ACCOUNT,
      };
      mockAccountRepository.findOne.mockResolvedValue(existingAccount);
      mockAccountRepository.save.mockResolvedValue(existingAccount);
      mockTransactionRepository.save.mockResolvedValue({ id: 'transaction-1' });

      await service.update({
        accountId: 'account-1',
        userId: 'user-123',
        dto: {
          name: 'Account',
          type: AccountType.CURRENT_ACCOUNT,
          currency: 'GBP',
          balance: 400,
          create_balance_transaction: true,
        },
      });

      expect(mockTransactionRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ accountId: 'account-1', amount: -600 }),
      );
    });

    it('should not create an adjustment when the currency changes too', async () => {
      const existingAccount = {
        id: 'account-1',
        user_id: 'user-123',
        name: 'Account',
        balance: 50,
        currency: 'GBP',
        type: AccountType.CURRENT_ACCOUNT,
      };
      mockAccountRepository.findOne.mockResolvedValue(existingAccount);
      mockAccountRepository.save.mockResolvedValue(existingAccount);
      mockGoalRepository.find.mockResolvedValue([]);

      await service.update({
        accountId: 'account-1',
        userId: 'user-123',
        dto: {
          name: 'Account',
          type: AccountType.CURRENT_ACCOUNT,
          currency: 'EUR',
          balance: 60,
          create_balance_transaction: true,
        },
      });

      expect(mockTransactionRepository.save).not.toHaveBeenCalled();
      expect(mockAccountRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({ balance: 60, currency: 'EUR' }),
      );
    });

    describe('saving goals when the currency changes', () => {
      const changeCurrency = (goals: Partial<SavingGoal>[]) => {
        mockAccountRepository.findOne.mockResolvedValue({
          id: 'account-1',
          user_id: 'user-123',
          currency: 'GBP',
          type: AccountType.SAVINGS,
        });
        mockGoalRepository.find.mockResolvedValue(goals);
        mockQuery.mockClear();
        return service.update({
          accountId: 'account-1',
          userId: 'user-123',
          dto: { currency: 'EUR' } as UpdateAccountRequest,
        });
      };

      it('should update the goals with the account', async () => {
        await changeCurrency([
          { id: 'only', accounts: ['account-1'], currency: 'GBP' },
          { id: 'not-linked', accounts: ['account-2'], currency: 'GBP' },
          // It mixes currencies, and this account doesn't count towards it, so
          // it doesn't refuse the change. It follows if the two now agree.
          { id: 'older', accounts: ['account-1', 'other'], currency: 'EUR' },
        ]);

        expect(mockAccountRepository.save).toHaveBeenCalledOnce();
        expect(mockQuery).toHaveBeenLastCalledWith(
          expect.stringContaining('UPDATE "saving_goals"'),
          [['only', 'older']],
        );
        expect(mockQuery).toHaveBeenCalledAfter(mockAccountRepository.save);
      });

      it.each([
        ['is already in the new currency', [{ id: 'other', currency: 'EUR' }]],
        ['was deleted', []],
      ])('should allow it when the other account %s', async (_name, others) => {
        mockAccountRepository.find.mockResolvedValue(others);
        await changeCurrency([
          { id: 'two', accounts: ['account-1', 'other'], currency: 'GBP' },
        ]);

        expect(mockAccountRepository.save).toHaveBeenCalledOnce();
      });

      it('should save nothing if a goal has other accounts too', async () => {
        mockAccountRepository.find.mockResolvedValue([
          { id: 'account-1', currency: 'GBP' },
          { id: 'other', currency: 'GBP' },
        ]);
        await expect(
          changeCurrency([
            { id: 'only', accounts: ['account-1'], currency: 'GBP' },
            { id: 'two', accounts: ['account-1', 'other'], currency: 'GBP' },
          ]),
        ).rejects.toMatchObject({
          status: 409,
          response: { code: 'account_in_shared_goal' },
        });

        expect(mockQuery).not.toHaveBeenCalled();
        expect(mockAccountRepository.save).not.toHaveBeenCalled();
      });
    });

    it('should not create adjustment transaction when balance difference is zero', async () => {
      const userId = 'user-123';
      const accountId = 'account-1';
      const dto: UpdateAccountRequest = {
        name: 'Account',
        type: AccountType.CURRENT_ACCOUNT,
        currency: 'GBP',
        balance: 1000,
        create_balance_transaction: true,
      };

      const existingAccount = {
        id: accountId,
        user_id: userId,
        name: 'Account',
        balance: 1000,
        currency: 'GBP',
        type: AccountType.CURRENT_ACCOUNT,
      };

      mockAccountRepository.findOne.mockResolvedValue(existingAccount);
      mockAccountRepository.save.mockResolvedValue(existingAccount);

      await service.update({ accountId, dto, userId });

      expect(mockTransactionRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('findOneById', () => {
    it('should return an account by id', async () => {
      const accountId = 'account-1';
      const mockAccount = {
        id: accountId,
        user_id: 'user-123',
        name: 'Account',
        balance: 1000,
        currency: 'GBP',
        type: AccountType.CURRENT_ACCOUNT,
      };

      mockAccountRepository.findOne.mockResolvedValue(mockAccount);

      const result = await service.findOneById(accountId);

      expect(result).toEqual(mockAccount);
      expect(mockAccountRepository.findOne).toHaveBeenCalledWith({
        where: { id: accountId },
        relations: { institution: true },
      });
    });

    it('should throw NotFoundException when account does not exist', async () => {
      const accountId = 'non-existent';
      mockAccountRepository.findOne.mockResolvedValue(null);

      await expect(service.findOneById(accountId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findAll', () => {
    it('should return all accounts', async () => {
      const mockAccounts = [
        {
          id: 'account-1',
          user_id: 'user-1',
          name: 'Account 1',
          balance: 1000,
        },
        {
          id: 'account-2',
          user_id: 'user-2',
          name: 'Account 2',
          balance: 2000,
        },
      ];

      mockAccountRepository.find.mockResolvedValue(mockAccounts);

      const result = await service.findAll();

      expect(result).toEqual(mockAccounts);
      expect(mockAccountRepository.find).toHaveBeenCalledWith({
        relations: { institution: true },
      });
    });
  });

  describe('removeUserAccount', () => {
    beforeEach(() => {
      mockLinkRepository.find.mockResolvedValue([]);
      mockGoalRepository.find.mockResolvedValue([]);
    });

    it('waits for the bank jobs of a linked account before locking it', async () => {
      const account = { id: 'account-1', user_id: 'user-123' };
      mockLinkRepository.find.mockResolvedValue([{ provider: 'nordigen' }]);
      mockAccountRepository.findOne.mockResolvedValue(account);

      await service.removeUserAccount({
        user_id: account.user_id,
        account_id: account.id,
      });

      expect(mockConnectionRepository.find).toHaveBeenCalledWith({
        where: { user_id: account.user_id, provider_id: In(['nordigen']) },
        lock: { mode: 'pessimistic_write' },
      });
      expect(mockConnectionRepository.find).toHaveBeenCalledBefore(
        mockAccountRepository.findOne,
      );
    });

    it('takes the account out of the goals that use it', async () => {
      const account = { id: 'account-1', user_id: 'user-123' };
      mockAccountRepository.findOne.mockResolvedValue(account);
      mockGoalRepository.find.mockResolvedValue([
        { id: 'goal-1', accounts: ['account-1', 'account-2'] },
        { id: 'goal-2', accounts: ['account-2'] },
      ]);

      await service.removeUserAccount({
        user_id: account.user_id,
        account_id: account.id,
      });

      expect(mockGoalRepository.save).toHaveBeenCalledExactlyOnceWith([
        { id: 'goal-1', accounts: ['account-2'] },
      ]);
    });

    it('should remove a user account', async () => {
      const userId = 'user-123';
      const accountId = 'account-1';
      const mockAccount = {
        id: accountId,
        user_id: userId,
        name: 'Account',
        balance: 1000,
      };

      mockAccountRepository.findOne.mockResolvedValue(mockAccount);
      mockAccountRepository.remove.mockResolvedValue(mockAccount);

      const result = await service.removeUserAccount({
        user_id: userId,
        account_id: accountId,
      });

      expect(result).toEqual(mockAccount);
      expect(mockAccountRepository.findOne).toHaveBeenCalledWith({
        where: {
          id: accountId,
          user_id: userId,
        },
        lock: { mode: 'pessimistic_write' },
      });
      expect(mockTransactionRepository.delete).toHaveBeenCalledWith({
        accountId,
      });
      expect(mockAccountRepository.remove).toHaveBeenCalledWith(mockAccount);
    });

    it('should throw NotFoundException when account does not exist', async () => {
      const userId = 'user-123';
      const accountId = 'non-existent';

      mockAccountRepository.findOne.mockResolvedValue(null);

      await expect(
        service.removeUserAccount({ user_id: userId, account_id: accountId }),
      ).rejects.toThrow(NotFoundException);
      expect(mockTransactionRepository.delete).not.toHaveBeenCalled();
    });
  });
});
