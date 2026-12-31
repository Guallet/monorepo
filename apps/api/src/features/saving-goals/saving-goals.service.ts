import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateSavingGoalDto } from './dto/create-saving-goal.dto';
import { UpdateSavingGoalDto } from './dto/update-saving-goal.dto';
import { SavingGoal } from './entities/saving-goal.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Any, Repository } from 'typeorm';
import { ACCOUNT_ORDER } from 'src/features/accounts/accounts.service';
import { Account } from 'src/features/accounts/entities/account.entity';
import { removeEntity } from 'src/database/remove-entity';

@Injectable()
export class SavingGoalsService {
  private readonly logger = new Logger(SavingGoalsService.name);

  constructor(
    @InjectRepository(SavingGoal)
    private readonly repository: Repository<SavingGoal>,
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
  ) {}

  /** The accounts whose balances can count towards the user's goals. */
  async findUserAccounts(userId: string): Promise<Account[]> {
    return await this.accountRepository.find({
      where: { user_id: userId },
      order: ACCOUNT_ORDER,
    });
  }

  /**
   * Returns the ids without duplicates, as they are stored.
   *
   * @throws BadRequestException if any of them isn't an account of the user
   */
  private async getOwnedAccountIds(
    userId: string,
    accountIds: string[],
  ): Promise<string[]> {
    // UUIDs can be sent in upper case, but goals compare them as text.
    const ids = [...new Set(accountIds.map((id) => id.toLowerCase()))];
    const owned = await this.accountRepository.countBy({
      // One parameter: In() has one per id, and PostgreSQL takes 65,535.
      id: Any(ids),
      user_id: userId,
    });
    if (owned !== ids.length) {
      // Doesn't say which one: it could be the account of another user.
      throw new BadRequestException('Account not found');
    }
    return ids;
  }

  async create({
    userId,
    request,
  }: {
    userId: string;
    request: CreateSavingGoalDto;
  }): Promise<SavingGoal> {
    const accounts = await this.getOwnedAccountIds(userId, request.accounts);
    const savingGoal = this.repository.create({
      userId: userId,
      name: request.name,
      description: request.description,
      target_amount: request.targetAmount,
      target_date: request.targetDate
        ? new Date(request.targetDate)
        : undefined,
      accounts,
      priority: request.priority,
    });
    return await this.repository.save(savingGoal);
  }

  async findAllUserSavingGoals({
    userId,
  }: {
    userId: string;
  }): Promise<SavingGoal[]> {
    return await this.repository.find({ where: { userId } });
  }

  async findByIdForUser({
    id,
    userId,
  }: {
    id: string;
    userId: string;
  }): Promise<SavingGoal> {
    const goal = await this.repository.findOne({
      where: { id: id, userId: userId },
    });
    if (!goal) {
      throw new NotFoundException('Saving goal not found');
    }
    return goal;
  }

  async findById(id: string): Promise<SavingGoal> {
    const goal = await this.repository.findOne({
      where: { id },
    });
    if (!goal) {
      throw new NotFoundException('Saving goal not found');
    }
    return goal;
  }

  async update({
    userId,
    savingGoalId,
    request,
  }: {
    userId: string;
    savingGoalId: string;
    request: UpdateSavingGoalDto;
  }): Promise<SavingGoal> {
    const goal = await this.findByIdForUser({ id: savingGoalId, userId });
    if (!goal) {
      throw new NotFoundException('Saving goal not found');
    }

    const { targetAmount, targetDate, accounts, ...fields } = request;
    const accountIds = accounts
      ? await this.getOwnedAccountIds(userId, accounts)
      : goal.accounts;
    this.repository.merge(goal, fields);
    goal.accounts = accountIds;
    goal.target_amount = targetAmount ?? goal.target_amount;
    if (targetDate !== undefined) {
      goal.target_date = targetDate ? new Date(targetDate) : null;
    }
    return await this.repository.save(goal);
  }

  async remove({
    userId,
    id,
  }: {
    userId: string;
    id: string;
  }): Promise<SavingGoal> {
    const goal = await this.findByIdForUser({ id, userId });
    if (!goal) {
      throw new NotFoundException('Saving goal not found');
    }
    return removeEntity(this.repository, goal);
  }
}
