import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Account } from 'src/features/accounts/entities/account.entity';
import { Budget } from 'src/features/budgets/entities/budget.entity';
import { PropertiesService } from 'src/features/properties/properties.service';
import { RegularPayment } from 'src/features/regular-payments/entities/regular-payment.entity';
import { SavingGoal } from 'src/features/saving-goals/entities/saving-goal.entity';
import { Transaction } from 'src/features/transactions/entities/transaction.entity';
import { AiFinancialContextService } from './ai-financial-context.service';

describe('AiFinancialContextService', () => {
  let service: AiFinancialContextService;

  const mockPropertiesService = { findAllUserProperties: vi.fn() };
  const mockAccountRepository = { find: vi.fn() };
  const mockTransactionRepository = { find: vi.fn() };
  const mockBudgetRepository = { find: vi.fn() };
  const mockSavingGoalRepository = { find: vi.fn() };
  const mockRegularPaymentRepository = { find: vi.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiFinancialContextService,
        {
          provide: PropertiesService,
          useValue: mockPropertiesService,
        },
        {
          provide: getRepositoryToken(Account),
          useValue: mockAccountRepository,
        },
        {
          provide: getRepositoryToken(Transaction),
          useValue: mockTransactionRepository,
        },
        {
          provide: getRepositoryToken(Budget),
          useValue: mockBudgetRepository,
        },
        {
          provide: getRepositoryToken(SavingGoal),
          useValue: mockSavingGoalRepository,
        },
        {
          provide: getRepositoryToken(RegularPayment),
          useValue: mockRegularPaymentRepository,
        },
      ],
    }).compile();

    service = module.get<AiFinancialContextService>(AiFinancialContextService);
    vi.clearAllMocks();
    mockPropertiesService.findAllUserProperties.mockResolvedValue([]);
    mockAccountRepository.find.mockResolvedValue([]);
    mockTransactionRepository.find.mockResolvedValue([]);
    mockBudgetRepository.find.mockResolvedValue([]);
    mockSavingGoalRepository.find.mockResolvedValue([]);
    mockRegularPaymentRepository.find.mockResolvedValue([]);
  });

  it('aggregates transactions per month and category without leaking descriptions', async () => {
    mockTransactionRepository.find.mockResolvedValue([
      {
        amount: '-10.50',
        date: new Date('2026-05-04'),
        description: 'TESCO STORES 0345',
        category: { name: 'Groceries' },
      },
      {
        amount: '-4.50',
        date: new Date('2026-05-20'),
        description: 'SAINSBURYS LOCAL',
        category: { name: 'Groceries' },
      },
      {
        amount: '2000',
        date: new Date('2026-05-28'),
        description: 'ACME PAYROLL',
        category: null,
      },
    ]);

    const summary = JSON.parse(await service.buildSummary('user-123')) as {
      monthlySpendingByCategory: Record<string, Record<string, number>>;
      monthlyTotals: Record<string, { income: number; expenses: number }>;
    };

    expect(summary.monthlySpendingByCategory['2026-05']).toEqual({
      Groceries: -15,
      Untagged: 2000,
    });
    expect(summary.monthlyTotals['2026-05']).toEqual({
      income: 2000,
      expenses: -15,
    });
    expect(JSON.stringify(summary)).not.toContain('TESCO');
  });

  it('includes accounts, budgets, goals, and regular payments', async () => {
    mockAccountRepository.find.mockResolvedValue([
      { name: 'Current', type: 'current', balance: '120.55', currency: 'GBP' },
    ]);
    mockBudgetRepository.find.mockResolvedValue([
      {
        name: 'Food',
        amount: '400',
        currency: 'GBP',
        categories: [{ name: 'Groceries' }],
      },
    ]);
    mockSavingGoalRepository.find.mockResolvedValue([
      {
        name: 'Holiday',
        target_amount: 1500,
        currency: 'GBP',
        target_date: null,
      },
    ]);
    mockRegularPaymentRepository.find.mockResolvedValue([
      {
        name: 'Netflix',
        type: 'subscription',
        amount: '9.99',
        currency: 'GBP',
        cadence: 'monthly',
        category: { name: 'Entertainment' },
      },
    ]);

    const summary = JSON.parse(await service.buildSummary('user-123')) as {
      accounts: unknown[];
      budgets: unknown[];
      savingGoals: unknown[];
      regularPayments: unknown[];
    };

    expect(summary.accounts).toEqual([
      { name: 'Current', type: 'current', balance: 120.55, currency: 'GBP' },
    ]);
    expect(summary.budgets).toEqual([
      { name: 'Food', amount: 400, currency: 'GBP', categories: ['Groceries'] },
    ]);
    expect(summary.savingGoals).toEqual([
      {
        name: 'Holiday',
        targetAmount: 1500,
        currency: 'GBP',
        targetDate: null,
      },
    ]);
    expect(summary.regularPayments).toEqual([
      {
        name: 'Netflix',
        type: 'subscription',
        amount: 9.99,
        currency: 'GBP',
        cadence: 'monthly',
        category: 'Entertainment',
      },
    ]);
  });

  it('includes owned properties without their address and notes', async () => {
    const property = {
      name: 'Home',
      address: 'Secret street',
      notes: 'Secret note',
      purchase_date: null,
      sale_date: null,
      valuations: [
        { date: '2026-01-01', amount: '300000', currency: 'GBP' },
        { date: '2025-01-01', amount: '280000', currency: 'GBP' },
      ],
      mortgages: [{ balance: '-100000', currency: 'GBP' }],
    };
    mockPropertiesService.findAllUserProperties.mockResolvedValue([
      property,
      { ...property, name: 'Old home', sale_date: '2026-02-01' },
      {
        ...property,
        name: 'Mixed home',
        mortgages: [{ balance: '-100000', currency: 'EUR' }],
      },
    ]);

    const text = await service.buildSummary('user-123');

    expect((JSON.parse(text) as { properties: unknown }).properties).toEqual([
      {
        name: 'Home',
        currentValue: 300000,
        valuedOn: '2026-01-01',
        mortgageDebt: 100000,
        equity: 200000,
        currency: 'GBP',
      },
      {
        name: 'Mixed home',
        currentValue: 300000,
        valuedOn: '2026-01-01',
        mortgageDebt: null,
        equity: null,
        currency: 'GBP',
      },
    ]);
    expect(text).not.toContain('Secret');
    expect(text).toContain('a separate total for each currency');
  });
});
