import {
  ConflictException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Account } from './entities/account.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Any, EntityManager, In, Repository } from 'typeorm';
import { CreateAccountRequest } from './dto/create-account-request.dto';
import { AccountType } from './entities/accountType.model';
import { UpdateAccountRequest } from './dto/update-account-request.dto';
import { AccountSource } from './entities/accountSource.model';
import { Transaction } from '../transactions/entities/transaction.entity';
import { BankConnection } from '../openbanking/entities/bank-connection.entity';
import { ConnectedAccount } from '../openbanking/entities/connected-account.entity';
import { SavingGoal } from '../saving-goals/entities/saving-goal.entity';
import { lockUser } from '../users/lock-user';
import { updateGoalCurrencies } from '../saving-goals/update-goal-currencies';
import { InstitutionsService } from '../institutions/institutions.service';
import { balanceAdjustment } from './balance-adjustment';
import { removeEntity } from 'src/database/remove-entity';

/** The order accounts are listed in. */
export const ACCOUNT_ORDER = { created_at: 'ASC', id: 'ASC' } as const;

@Injectable()
export class AccountsService {
  private readonly logger = new Logger(AccountsService.name);

  constructor(
    @InjectRepository(Account)
    private readonly repository: Repository<Account>,
    private readonly institutionsService: InstitutionsService,
  ) {}

  async findAllUserAccounts(userId: string): Promise<Account[]> {
    this.logger.debug(`Getting accounts for user ${userId}`);
    return await this.repository.find({
      where: { user_id: userId },
      relations: {
        institution: true,
      },
      order: ACCOUNT_ORDER,
    });
  }

  async getUserAccount(userId: string, accountId: string): Promise<Account> {
    const account = await this.repository.findOne({
      where: {
        id: accountId,
        user_id: userId,
      },
      relations: {
        institution: true,
      },
    });

    if (account == null) {
      throw new NotFoundException();
    }

    return account;
  }

  async create(args: {
    user_id: string;
    dto: CreateAccountRequest;
    /** Of the caller's transaction, to create the account as a part of it. */
    manager?: EntityManager;
  }): Promise<Account> {
    const { user_id, dto, manager = this.repository.manager } = args;

    let institutionId: string | null = null;
    if (dto.institution_id) {
      const institution = await this.institutionsService.findOne({
        id: dto.institution_id,
        user_id,
      });
      institutionId = institution.id;
    }

    let normalizedInitialBalance = dto.initial_balance ?? 0;

    // Depending on the account type, the balance would be negative or positive
    if (dto.initial_balance) {
      switch (dto.type) {
        case AccountType.CREDIT_CARD:
        case AccountType.LOAN:
        case AccountType.MORTGAGE:
          // If balance is positive, flip the sign
          // because credit cards and loans are negative balances
          // (you owe money)
          normalizedInitialBalance = -Math.abs(dto.initial_balance);
          break;
        default:
          // NO-OP
          break;
      }
    }

    // Both or neither: a retry after a failure must not add a second account.
    return manager.transaction(async (transaction) => {
      const savedAccount = await transaction.getRepository(Account).save({
        user_id: user_id,
        name: dto.name,
        balance: normalizedInitialBalance,
        currency: dto.currency ?? 'GBP',
        type: dto.type ?? AccountType.UNKNOWN,
        source: (dto.source as AccountSource) ?? AccountSource.UNKNOWN,
        source_name: dto.source_name,
        institutionId,
        properties: dto.properties ?? null,
      });

      if (dto.create_balance_transaction && normalizedInitialBalance !== 0) {
        this.logger.debug(
          `Creating initial balance transaction for account ${savedAccount.id}`,
        );
        await transaction.getRepository(Transaction).save({
          accountId: savedAccount.id,
          amount: normalizedInitialBalance,
          currency: savedAccount.currency,
          date: new Date(),
          description: 'Initial balance',
          notes: 'Created during account creation',
        });
      }

      return savedAccount;
    });
  }

  async update(args: {
    accountId: string;
    dto: UpdateAccountRequest;
    userId: string;
  }): Promise<Account> {
    const { accountId, dto, userId } = args;

    // Before the transaction, so the account is not locked meanwhile.
    if (dto.institution_id) {
      await this.institutionsService.findOne({
        id: dto.institution_id,
        user_id: userId,
      });
    }

    return this.repository.manager.transaction(async (manager) => {
      const accounts = manager.getRepository(Account);
      // Locked, so two updates at once can't adjust from the same old balance.
      const dbEntity = await accounts.findOne({
        where: { id: accountId, user_id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!dbEntity) {
        throw new NotFoundException();
      }

      const balance = dto.balance ?? dbEntity.balance;
      const currency = dto.currency ?? dbEntity.currency;
      const type = dto.type ?? dbEntity.type;

      if (
        dbEntity.propertyId &&
        (type !== AccountType.MORTGAGE ||
          currency.toUpperCase() !== dbEntity.currency.toUpperCase())
      ) {
        throw new ConflictException(
          "Unlink the mortgage from its property before you change the account's type or currency",
        );
      }

      const isNewCurrency =
        currency.toUpperCase() !== dbEntity.currency.toUpperCase();
      const goalIds = isNewCurrency
        ? await this.lockGoalsThatFollow(manager, dbEntity, currency)
        : [];

      if (typeof dto.balance === 'number' && dto.create_balance_transaction) {
        const amount = balanceAdjustment(dbEntity, {
          balance: dto.balance,
          currency,
        });
        if (amount !== 0) {
          this.logger.debug(
            `Creating balance transaction for account ${accountId} due to balance update`,
          );
          await manager.getRepository(Transaction).save({
            accountId: accountId,
            amount,
            currency: dbEntity.currency,
            date: new Date(),
            description: 'Manual balance adjustment',
            notes: 'Created due to manual account balance update',
          });
        }
      }

      const saved = await accounts.save({
        balance,
        id: accountId,
        user_id: userId,
        name: dto.name ?? dbEntity.name,
        currency,
        type,
        // Omitted keeps the stored value; an explicit null clears it.
        institutionId:
          dto.institution_id === undefined
            ? dbEntity.institutionId
            : dto.institution_id,
        properties:
          dto.properties === undefined ? dbEntity.properties : dto.properties,
      });
      await updateGoalCurrencies(manager, goalIds);
      return saved;
    });
  }

  async findOneById(id: string): Promise<Account> {
    const entity = await this.repository.findOne({
      where: {
        id: id,
      },
      relations: {
        institution: true,
      },
    });

    if (!entity) {
      throw new NotFoundException();
    }
    return entity;
  }

  async findAll(): Promise<Account[]> {
    return this.repository.find({
      relations: {
        institution: true,
      },
    });
  }

  /**
   * Deletes the account and all its transactions, and takes it out of the
   * user's saving goals.
   */
  async removeUserAccount(args: {
    user_id: string;
    account_id: string;
  }): Promise<Account> {
    return this.repository.manager.transaction(async (manager) => {
      await this.waitForBankJobs(manager, args);
      await lockUser(manager, args.user_id);
      const accounts = manager.getRepository(Account);
      // Locked, so nobody adds transactions to it in the meantime.
      const account = await accounts.findOne({
        where: { id: args.account_id, user_id: args.user_id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!account) {
        throw new NotFoundException();
      }

      await manager
        .getRepository(Transaction)
        .delete({ accountId: account.id });
      const goalIds = await this.removeFromSavingGoals(manager, account);
      const removed = await removeEntity(accounts, account);
      await updateGoalCurrencies(manager, goalIds);
      return removed;
    });
  }

  /**
   * Bank jobs hold the lock of their connection while they write through other
   * database connections. Waiting for them before locking anything else avoids
   * a deadlock with a sync of this account.
   */
  private async waitForBankJobs(
    manager: EntityManager,
    { user_id, account_id }: { user_id: string; account_id: string },
  ): Promise<void> {
    const links = await manager.getRepository(ConnectedAccount).find({
      where: { user_id, guallet_account_id: account_id },
    });
    if (links.length === 0) return;
    await manager.getRepository(BankConnection).find({
      where: {
        user_id,
        provider_id: In(links.map(({ provider }) => provider)),
      },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /**
   * A goal uses the currency of its accounts, and follows them when they all
   * have another one.
   *
   * @returns the ids of every goal with the account
   * @throws ConflictException if an account would stop counting towards a goal
   */
  private async lockGoalsThatFollow(
    manager: EntityManager,
    account: Account,
    currency: string,
  ): Promise<string[]> {
    const linked = await this.lockLinkedSavingGoals(manager, account);
    const goalIds = linked.map(({ id }) => id);
    // The account already doesn't count towards the others.
    const goals = linked.filter(
      (goal) => goal.currency === account.currency.toUpperCase(),
    );
    if (goals.length === 0) return goalIds;
    // Goals can keep the ids of accounts deleted long ago.
    const others = await manager.getRepository(Account).find({
      select: { id: true, currency: true },
      where: {
        id: Any(goals.flatMap(({ accounts }) => accounts)),
        user_id: account.user_id,
      },
    });
    const isBlocked = others.some(
      (other) =>
        other.id !== account.id &&
        other.currency.toUpperCase() !== currency.toUpperCase(),
    );
    if (isBlocked) {
      throw new ConflictException({
        statusCode: HttpStatus.CONFLICT,
        error: 'Conflict',
        code: 'account_in_shared_goal',
        message:
          'Unlink the account from the saving goals it shares with other accounts before you change its currency',
      });
    }
    return goalIds;
  }

  /** Goals keep a plain list of account ids, so no foreign key does this. */
  private async removeFromSavingGoals(
    manager: EntityManager,
    account: Account,
  ): Promise<string[]> {
    const linked = await this.lockLinkedSavingGoals(manager, account);
    for (const goal of linked) {
      goal.accounts = goal.accounts.filter((id) => id !== account.id);
    }
    if (linked.length > 0) {
      await manager.getRepository(SavingGoal).save(linked);
    }
    return linked.map(({ id }) => id);
  }

  private async lockLinkedSavingGoals(
    manager: EntityManager,
    account: Account,
  ): Promise<SavingGoal[]> {
    const goals = await manager.getRepository(SavingGoal).find({
      where: { userId: account.user_id },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    return goals.filter(({ accounts }) => accounts.includes(account.id));
  }
}
