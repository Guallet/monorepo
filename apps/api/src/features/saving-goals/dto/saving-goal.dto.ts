import { ApiProperty } from '@nestjs/swagger';
import type { Account } from 'src/features/accounts/entities/account.entity';
import { addExact, subtractExact } from 'src/utils/exact-decimal';
import { SavingGoal } from '../entities/saving-goal.entity';

type LinkedAccount = Pick<Account, 'balance' | 'currency' | 'id'>;

/**
 * The balance of a goal's accounts. New goals can only link accounts in their
 * currency, but older ones may mix them. Those can't be added without an
 * exchange rate, so only the ones in the goal's currency count.
 */
function getCurrentAmount(
  goal: SavingGoal,
  userAccounts: readonly LinkedAccount[],
): number {
  return userAccounts
    .filter(
      ({ currency, id }) =>
        goal.accounts.includes(id) && currency.toUpperCase() === goal.currency,
    )
    .reduce((total, { balance }) => addExact(total, balance), 0);
}

type Progress = Pick<
  SavingGoalDto,
  | 'currentAmount'
  | 'progressPercentage'
  | 'isCompleted'
  | 'isOverdue'
  | 'remainingAmount'
>;

const HIDDEN_PROGRESS: Progress = {
  currentAmount: null,
  progressPercentage: null,
  isCompleted: null,
  isOverdue: null,
  remainingAmount: null,
};

function getProgress(
  currentAmount: number,
  targetAmount: number,
  isPastTargetDate: boolean,
): Progress {
  const isCompleted = targetAmount > 0 && currentAmount >= targetAmount;
  return {
    currentAmount,
    progressPercentage:
      targetAmount > 0
        ? Math.min(100, Math.max(0, (currentAmount / targetAmount) * 100))
        : 0,
    isCompleted,
    isOverdue: isPastTargetDate && !isCompleted,
    remainingAmount: Math.max(0, subtractExact(targetAmount, currentAmount)),
  };
}

const NEEDS_ACCOUNTS_READ = 'Null for tokens without the accounts:read scope';

export class SavingGoalDto {
  @ApiProperty({ description: 'The id for the saving goal' })
  id: string;

  @ApiProperty({ description: 'The name of the saving goal' })
  name: string;

  @ApiProperty({
    required: false,
    description: 'The description of the saving goal',
    nullable: true,
  })
  description?: string;

  @ApiProperty({ description: 'The target amount to be saved' })
  targetAmount: number;

  @ApiProperty({
    description: 'The ISO 4217 code of the currency of every amount',
    example: 'GBP',
  })
  currency: string;

  @ApiProperty({
    required: false,
    description: 'The target date for the saving goal',
    type: String,
    format: 'date-time',
    nullable: true,
  })
  targetDate?: Date | null;

  @ApiProperty({
    description: 'The account ids used as source for the saving goal',
    type: [String],
  })
  accounts: string[];

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'The priority of the saving goal (lower number means higher priority)',
  })
  priority: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: `The current amount saved: the sum of the linked account balances in the goal's currency, negative if they are overdrawn. ${NEEDS_ACCOUNTS_READ}`,
  })
  currentAmount: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: `Progress towards the goal as a percentage (0-100). ${NEEDS_ACCOUNTS_READ}`,
  })
  progressPercentage: number | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: `Whether the goal has been reached. ${NEEDS_ACCOUNTS_READ}`,
  })
  isCompleted: boolean | null;

  @ApiProperty({
    type: Boolean,
    nullable: true,
    description: `Whether the target date has passed without completing the goal. ${NEEDS_ACCOUNTS_READ}`,
  })
  isOverdue: boolean | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: `Amount still needed to reach the target. ${NEEDS_ACCOUNTS_READ}`,
  })
  remainingAmount: number | null;

  @ApiProperty({
    type: Number,
    description:
      'Days remaining until the target date, negative if overdue, null if no target date',
    nullable: true,
  })
  daysRemaining: number | null;

  /**
   * `userAccounts` are all of the goal owner's accounts, or null if the caller
   * may not see their balances. Every figure that depends on them is then null:
   * the percentage alone would be enough to work out the balance.
   */
  static fromDomain(
    domain: SavingGoal,
    userAccounts: readonly LinkedAccount[] | null,
  ): SavingGoalDto {
    const targetAmount = Number(domain.target_amount);
    const now = new Date();
    const targetDate = domain.target_date ?? null;
    const daysRemaining = targetDate
      ? Math.ceil(
          (targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
        )
      : null;

    return {
      id: domain.id,
      name: domain.name,
      description: domain.description,
      targetAmount: targetAmount,
      currency: domain.currency,
      targetDate: domain.target_date,
      accounts: domain.accounts,
      priority: domain.priority ?? null,
      ...(userAccounts
        ? getProgress(
            getCurrentAmount(domain, userAccounts),
            targetAmount,
            targetDate !== null && targetDate < now,
          )
        : HIDDEN_PROGRESS),
      daysRemaining: daysRemaining,
    };
  }
}
