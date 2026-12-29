export type SavingGoalDto = {
  id: string;
  name: string;
  description?: string | null;
  targetAmount: number;
  /** ISO 8601 date-time; JSON carries dates as strings. */
  targetDate?: string | null;
  accounts: string[];
  priority: number | null;
  // The API sends null for the next five to tokens without `accounts:read`. The
  // apps sign in with a session, which always gets them.
  currentAmount: number;
  progressPercentage: number;
  isCompleted: boolean;
  isOverdue: boolean;
  remainingAmount: number;
  daysRemaining: number | null;
};

export type CreateSavingGoalRequest = {
  name: string;
  description?: string;
  targetAmount: number;
  targetDate?: Date;
  accounts: string[];
  priority?: number;
};

export type UpdateSavingGoalRequest = {
  name?: string;
  description?: string;
  targetAmount?: number;
  targetDate?: Date | null;
  accounts?: string[];
  priority?: number;
};
