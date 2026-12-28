import { ApiProperty } from '@nestjs/swagger';
import type { Account } from 'src/features/accounts/entities/account.entity';
import { SavingGoal } from '../entities/saving-goal.entity';

type LinkedAccount = Pick<Account, 'balance' | 'currency' | 'id'>;

/** More than any currency's smallest unit; anything beyond is float noise. */
const MAX_DECIMALS = 8;

function withoutFloatNoise(amount: number): number {
  // Adding 0 turns -0 into 0.
  return Number(amount.toFixed(MAX_DECIMALS)) + 0;
}

/**
 * The balance of a goal's accounts. New goals can only link accounts in one
 * currency, but older ones may mix them. Those can't be added without an
 * exchange rate, so only the first linked account's currency counts, which is
 * also the one the apps show.
 */
function getCurrentAmount(
  goal: SavingGoal,
  userAccounts: readonly LinkedAccount[],
): number {
  const linked = userAccounts.filter(({ id }) => goal.accounts.includes(id));
  return withoutFloatNoise(
    linked
      .filter(({ currency }) => currency === linked[0].currency)
      // PostgreSQL decimals arrive as strings.
      .reduce((total, { balance }) => total + Number(balance), 0),
  );
}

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
    description:
      'The current amount saved: the sum of the linked account balances, negative if they are overdrawn',
  })
  currentAmount: number;

  @ApiProperty({
    description: 'Progress towards the goal as a percentage (0-100)',
  })
  progressPercentage: number;

  @ApiProperty({
    description: 'Whether the goal has been reached',
  })
  isCompleted: boolean;

  @ApiProperty({
    description:
      'Whether the target date has passed without completing the goal',
  })
  isOverdue: boolean;

  @ApiProperty({
    description: 'Amount still needed to reach the target',
  })
  remainingAmount: number;

  @ApiProperty({
    type: Number,
    description:
      'Days remaining until the target date, negative if overdue, null if no target date',
    nullable: true,
  })
  daysRemaining: number | null;

  /** `userAccounts` are all of the goal owner's accounts. */
  static fromDomain(
    domain: SavingGoal,
    userAccounts: readonly LinkedAccount[],
  ): SavingGoalDto {
    const currentAmount = getCurrentAmount(domain, userAccounts);
    const targetAmount = Number(domain.target_amount);
    const isCompleted = targetAmount > 0 && currentAmount >= targetAmount;
    const progressPercentage =
      targetAmount > 0
        ? Math.min(100, Math.max(0, (currentAmount / targetAmount) * 100))
        : 0;

    const now = new Date();
    const targetDate = domain.target_date ?? null;
    const isOverdue = targetDate !== null && targetDate < now && !isCompleted;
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
      targetDate: domain.target_date,
      accounts: domain.accounts,
      priority: domain.priority ?? null,
      currentAmount: currentAmount,
      progressPercentage: progressPercentage,
      isCompleted: isCompleted,
      isOverdue: isOverdue,
      remainingAmount: Math.max(
        0,
        withoutFloatNoise(targetAmount - currentAmount),
      ),
      daysRemaining: daysRemaining,
    };
  }
}
