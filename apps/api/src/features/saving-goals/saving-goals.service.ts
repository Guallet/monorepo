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
import { User } from 'src/features/users/entities/user.entity';
import { removeEntity } from 'src/database/remove-entity';

/** Balances in other currencies can't be added without an exchange rate. */
function assertSameCurrency(currencies: string[], currency: string): void {
  if (currencies.some((code) => code !== currency)) {
    throw new BadRequestException(
      "The linked accounts must use the goal's currency",
    );
  }
}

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
   * Returns the accounts without duplicates, with their ids as they are stored.
   *
   * @throws BadRequestException if any of them isn't an account of the user
   */
  private async getOwnedAccounts(
    userId: string,
    accountIds: string[],
    accounts: Repository<Account>,
    lock = true,
  ): Promise<{ ids: string[]; currencies: string[] }> {
    // UUIDs can be sent in upper case, but goals compare them as text.
    const ids = [...new Set(accountIds.map((id) => id.toLowerCase()))];
    const owned = await accounts.find({
      ...(lock && {
        order: { id: 'ASC' as const },
        lock: { mode: 'pessimistic_read' as const },
      }),
      select: { id: true, currency: true },
      // One parameter: In() has one per id, and PostgreSQL takes 65,535.
      where: { id: Any(ids), user_id: userId },
    });
    if (owned.length !== ids.length) {
      // Doesn't say which one: it could be the account of another user.
      throw new BadRequestException('Account not found');
    }
    const currencies = new Set(
      owned.map(({ currency }) => currency.toUpperCase()),
    );
    return { ids, currencies: [...currencies] };
  }

  async create({
    userId,
    request,
  }: {
    userId: string;
    request: CreateSavingGoalDto;
  }): Promise<SavingGoal> {
    return this.repository.manager.transaction(async (manager) => {
      const goals = manager.getRepository(SavingGoal);
      // The insert needs this lock for its foreign key. Deleting the user locks
      // the user before the accounts, so the same order avoids a deadlock.
      await manager.getRepository(User).findOne({
        select: { id: true },
        where: { id: userId },
        lock: { mode: 'for_key_share' },
      });
      const { ids: accounts, currencies } = await this.getOwnedAccounts(
        userId,
        request.accounts,
        manager.getRepository(Account),
      );
      // Without a currency, it's the one the accounts share.
      const currency = request.currency ?? currencies[0];
      assertSameCurrency(currencies, currency);
      const savingGoal = goals.create({
        userId: userId,
        name: request.name,
        description: request.description,
        target_amount: request.targetAmount,
        currency,
        target_date: request.targetDate
          ? new Date(request.targetDate)
          : undefined,
        accounts,
        priority: request.priority,
      });
      return await goals.save(savingGoal);
    });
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
    return this.repository.manager.transaction(async (manager) => {
      const goals = manager.getRepository(SavingGoal);
      const accountRepository = manager.getRepository(Account);
      // Account edits lock accounts before goals. Keep that order for new links.
      const linked = request.accounts
        ? await this.getOwnedAccounts(
            userId,
            request.accounts,
            accountRepository,
          )
        : undefined;
      const goal = await goals.findOne({
        where: { id: savingGoalId, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!goal) {
        throw new NotFoundException('Saving goal not found');
      }

      const { targetAmount, targetDate, accounts, ...fields } = request;
      const currency = request.currency ?? goal.currency;
      let accountIds = goal.accounts;
      if (accounts || currency !== goal.currency) {
        // Existing links are protected by the goal lock. Do not take an
        // account lock after it, as an account edit could be waiting for us.
        const owned =
          linked ??
          (await this.getOwnedAccounts(
            userId,
            accountIds,
            accountRepository,
            false,
          ));
        // Older goals can mix currencies: those can still change the rest, and
        // unlink accounts.
        const keepsCurrency =
          currency === goal.currency &&
          owned.ids.every((id) => goal.accounts.includes(id)) &&
          (owned.ids.length === goal.accounts.length ||
            owned.currencies.includes(currency));
        if (!keepsCurrency) assertSameCurrency(owned.currencies, currency);
        accountIds = owned.ids;
      }
      goals.merge(goal, fields);
      goal.accounts = accountIds;
      goal.currency = currency;
      goal.target_amount = targetAmount ?? goal.target_amount;
      if (targetDate !== undefined) {
        goal.target_date = targetDate ? new Date(targetDate) : null;
      }
      return await goals.save(goal);
    });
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
