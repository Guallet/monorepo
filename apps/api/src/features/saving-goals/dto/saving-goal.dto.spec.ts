import { SavingGoalDto } from './saving-goal.dto';
import { SavingGoal } from '../entities/saving-goal.entity';
import type { Account } from 'src/features/accounts/entities/account.entity';

function makeGoal(overrides: Partial<SavingGoal> = {}): SavingGoal {
  return {
    id: 'goal-1',
    userId: 'user-1',
    name: 'Test Goal',
    description: undefined,
    target_amount: 1000,
    currency: 'GBP',
    target_date: undefined,
    accounts: [],
    priority: undefined,
    ...overrides,
  } as SavingGoal;
}

const toDto = (goal: SavingGoal, accounts: Account[] = []) =>
  SavingGoalDto.fromDomain(goal, accounts);

describe('SavingGoalDto.fromDomain', () => {
  describe('priority', () => {
    it('returns the stored priority', () => {
      expect(toDto(makeGoal({ priority: 3 })).priority).toBe(3);
    });

    it('is null when no priority is stored', () => {
      expect(toDto(makeGoal()).priority).toBeNull();
    });
  });

  describe('linked account balances', () => {
    const account = (id: string, balance: number | string, currency = 'GBP') =>
      ({ id, balance, currency }) as Account;
    const goal = makeGoal({ accounts: ['a', 'b'] });

    it('adds the linked accounts only', () => {
      const dto = toDto(goal, [
        account('a', '100.10'),
        account('b', '200.20'),
        account('other', '999'),
      ]);
      expect(dto).toMatchObject({
        currentAmount: 300.3,
        remainingAmount: 699.7,
        isCompleted: false,
      });
      expect(dto.progressPercentage).toBeCloseTo(30.03);
    });

    it('ignores the case of the currency code', () => {
      const dto = toDto(goal, [account('a', 100), account('b', 50, 'gbp')]);
      expect(dto.currentAmount).toBe(150);
    });

    it('is 0 without linked accounts', () => {
      expect(toDto(goal, [account('other', 5)]).currentAmount).toBe(0);
    });

    it('completes a goal that is reached exactly', () => {
      const dto = toDto({ ...goal, target_amount: 0.3 } as SavingGoal, [
        account('a', '0.10'),
        account('b', '0.20'),
      ]);
      expect(dto).toMatchObject({
        currentAmount: 0.3,
        remainingAmount: 0,
        progressPercentage: 100,
        isCompleted: true,
      });
    });

    it('completes a large goal that is reached exactly', () => {
      const dto = toDto({ ...goal, target_amount: 100000000.2 } as SavingGoal, [
        account('a', '100000000.10'),
        account('b', '0.10'),
      ]);
      expect(dto).toMatchObject({
        currentAmount: 100000000.2,
        remainingAmount: 0,
        isCompleted: true,
      });
    });

    it('is never overdue once completed, and stops at 100%', () => {
      const dto = toDto(
        makeGoal({ accounts: ['a'], target_date: new Date('2020-01-01') }),
        [account('a', 2500)],
      );
      expect(dto).toMatchObject({
        currentAmount: 2500,
        remainingAmount: 0,
        progressPercentage: 100,
        isCompleted: true,
        isOverdue: false,
      });
    });

    it('stays at 0% when the accounts are overdrawn', () => {
      expect(toDto(goal, [account('a', '-50')])).toMatchObject({
        currentAmount: -50,
        remainingAmount: 1050,
        progressPercentage: 0,
      });
    });

    it('does not add different currencies together', () => {
      const dto = toDto(goal, [account('a', 100), account('b', 500, 'EUR')]);
      expect(dto.currentAmount).toBe(100);
      const inEuros = makeGoal({ accounts: ['a', 'b'], currency: 'EUR' });
      expect(
        toDto(inEuros, [account('a', 100), account('b', 500, 'EUR')]),
      ).toMatchObject({ currentAmount: 500, currency: 'EUR' });
    });
  });

  describe('progressPercentage', () => {
    it('is 0 when targetAmount is 0', () => {
      const dto = toDto(makeGoal({ target_amount: 0 }));
      expect(dto.progressPercentage).toBe(0);
    });

    it('is 0 when currentAmount is 0 and targetAmount > 0', () => {
      const dto = toDto(makeGoal({ target_amount: 1000 }));
      expect(dto.progressPercentage).toBe(0);
    });
  });

  describe('isCompleted', () => {
    it('is false when progress is below 100', () => {
      const dto = toDto(makeGoal({ target_amount: 1000 }));
      expect(dto.isCompleted).toBe(false);
    });

    it('is false when targetAmount is 0', () => {
      const dto = toDto(makeGoal({ target_amount: 0 }));
      expect(dto.isCompleted).toBe(false);
    });
  });

  describe('remainingAmount', () => {
    it('returns numbers for a decimal, which PostgreSQL sends as a string', () => {
      const dto = toDto(
        makeGoal({ target_amount: '99.50' as unknown as number }),
      );
      expect(dto.targetAmount).toBe(99.5);
      expect(dto.remainingAmount).toBe(99.5);
    });

    it('equals targetAmount when currentAmount is 0', () => {
      const dto = toDto(makeGoal({ target_amount: 1000 }));
      expect(dto.remainingAmount).toBe(1000);
    });

    it('is 0 when targetAmount is 0', () => {
      const dto = toDto(makeGoal({ target_amount: 0 }));
      expect(dto.remainingAmount).toBe(0);
    });
  });

  describe('daysRemaining', () => {
    it('is null when no target date is set', () => {
      const dto = toDto(makeGoal({ target_date: undefined }));
      expect(dto.daysRemaining).toBeNull();
    });

    it('is positive when target date is in the future', () => {
      const future = new Date();
      future.setDate(future.getDate() + 30);
      const dto = toDto(makeGoal({ target_date: future }));
      expect(dto.daysRemaining).toBeGreaterThan(0);
    });

    it('is negative when target date is in the past', () => {
      const past = new Date();
      past.setDate(past.getDate() - 10);
      const dto = toDto(makeGoal({ target_date: past }));
      expect(dto.daysRemaining).toBeLessThan(0);
    });
  });

  describe('isOverdue', () => {
    it('is false when no target date is set', () => {
      const dto = toDto(makeGoal({ target_date: undefined }));
      expect(dto.isOverdue).toBe(false);
    });

    it('is false when target date is in the future', () => {
      const future = new Date();
      future.setDate(future.getDate() + 30);
      const dto = toDto(makeGoal({ target_date: future }));
      expect(dto.isOverdue).toBe(false);
    });

    it('is true when target date is in the past and goal is not completed', () => {
      const past = new Date();
      past.setDate(past.getDate() - 10);
      const dto = toDto(makeGoal({ target_date: past, target_amount: 1000 }));
      expect(dto.isOverdue).toBe(true);
    });

    it('is true when target date is in the past regardless of targetAmount being 0', () => {
      const past = new Date();
      past.setDate(past.getDate() - 10);
      const dto = toDto(makeGoal({ target_date: past, target_amount: 0 }));
      // isCompleted is false when targetAmount=0 (progress=0%), so isOverdue=true
      expect(dto.isOverdue).toBe(true);
    });
  });

  describe('base fields', () => {
    it('maps entity fields correctly', () => {
      const targetDate = new Date('2026-12-31');
      const goal = makeGoal({
        id: 'g-1',
        name: 'Holiday',
        description: 'Christmas fund',
        target_amount: 2000,
        target_date: targetDate,
        accounts: ['acc-1', 'acc-2'],
      });

      const dto = toDto(goal);

      expect(dto.id).toBe('g-1');
      expect(dto.name).toBe('Holiday');
      expect(dto.description).toBe('Christmas fund');
      expect(dto.targetAmount).toBe(2000);
      expect(dto.targetDate).toEqual(targetDate);
      expect(dto.accounts).toEqual(['acc-1', 'acc-2']);
    });
  });
});
