import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource, In } from 'typeorm';
import type {
  DeepPartial,
  EntityTarget,
  FindOptionsWhere,
  ObjectLiteral,
} from 'typeorm';
import { Account } from '../src/features/accounts/entities/account.entity';
import { Property } from '../src/features/properties/entities/property.entity';
import { PropertyValuation } from '../src/features/properties/entities/property-valuation.entity';
import { AiAgent } from '../src/features/ai/entities/ai-agent.entity';
import { AiChatMessage } from '../src/features/ai/entities/ai-chat-message.entity';
import { AiChatSession } from '../src/features/ai/entities/ai-chat-session.entity';
import { AiProviderConnection } from '../src/features/ai/entities/ai-provider-connection.entity';
import { BankConnection } from '../src/features/openbanking/entities/bank-connection.entity';
import { Budget } from '../src/features/budgets/entities/budget.entity';
import {
  CategorizationRule,
  RuleCondition,
} from '../src/features/rules/entities/categorization-rule.entity';
import { Category } from '../src/features/categories/entities/category.entity';
import { ClassificationWork } from '../src/features/classification/entities/classification-work.entity';
import { Institution } from '../src/features/institutions/entities/institution.entity';
import { Notification } from '../src/features/notifications/entities/notification.entity';
import {
  RecurrenceCadence,
  RecurringPaymentType,
  RegularPayment,
} from '../src/features/regular-payments/entities/regular-payment.entity';
import { SavingGoal } from '../src/features/saving-goals/entities/saving-goal.entity';
import { Transaction } from '../src/features/transactions/entities/transaction.entity';
import { TransactionSuggestion } from '../src/features/classification/entities/transaction-suggestion.entity';
import { AiProvider } from '../src/features/ai/entities/ai-provider.enum';
import type { ClassificationLimits } from '../src/features/classification/classification-limits.service';
import { ClassificationState } from '../src/features/classification/entities/classification-state.entity';
import { DecisionConnection } from '../src/features/classification/entities/decision-connection.entity';
import { AuthAccount } from '../src/features/users/entities/auth-account.entity';
import { AuthSession } from '../src/features/users/entities/auth-session.entity';
import { User } from '../src/features/users/entities/user.entity';
import { UsersService } from '../src/features/users/users.service';

/** Needs a migrated database (`DATABASE_*` variables). */
describe('User deletion on PostgreSQL', () => {
  let dataSource: DataSource;
  let service: UsersService;
  const clear = vi.fn().mockRejectedValue(new Error('Redis is down'));
  const userId = randomUUID();
  const otherUserId = randomUUID();
  /** Rows without an owner column, which cannot be found once orphaned. */
  const transactionIds: Record<string, string[]> = {};
  const ruleIds: Record<string, string[]> = {};
  const propertyIds: Record<string, string> = {};

  const insertData = async (id: string) => {
    const insert = async <T extends { id: string }>(
      entity: EntityTarget<T>,
      values: DeepPartial<NoInfer<T>>,
    ) => (await dataSource.getRepository(entity).save(values)).id;
    const name = 'Test';
    const user_id = id;
    const money = { amount: 10, currency: 'GBP' };

    const institutionId = await insert(Institution, { user_id, name });
    const propertyId = await insert(Property, { user_id, name });
    await insert(PropertyValuation, {
      propertyId,
      date: '2026-01-01',
      ...money,
    });
    propertyIds[id] = propertyId;
    const accountId = await insert(Account, {
      user_id,
      propertyId,
      name,
      institutionId,
      balance: 10,
      currency: 'GBP',
    });
    const look = { name, icon: 'icon', colour: '#000000' };
    const parentId = await insert(Category, { user_id, ...look });
    const categoryId = await insert(Category, { user_id, parentId, ...look });
    const transactions = { accountId, date: new Date(), ...money };
    const transaction_id = await insert(Transaction, transactions);
    transactionIds[id] = [
      transaction_id,
      await insert(Transaction, { ...transactions, categoryId }),
    ];
    await insert(TransactionSuggestion, {
      user_id,
      transaction_id,
      source: 'rule',
      suggested_category_id: categoryId,
      fingerprint: 'test',
    });
    await insert(ClassificationWork, {
      user_id,
      transaction_id,
      transaction_revision: 1,
    });
    await insert(Budget, {
      user_id,
      name,
      ...money,
      categories: [{ id: categoryId }],
    });
    const ruleId = await insert(CategorizationRule, {
      userId: id,
      name,
      resultCategoryId: categoryId,
      order: 1,
      conditions: [
        { field: 'description', order: 1, operator: 'contains', value: 'a' },
      ],
    });
    ruleIds[id] = [ruleId];
    await insert(RegularPayment, {
      user_id,
      name,
      ...money,
      type: RecurringPaymentType.SUBSCRIPTION,
      cadence: RecurrenceCadence.MONTHLY,
      category: { id: categoryId },
    });
    await insert(SavingGoal, {
      userId: id,
      name,
      target_amount: 10,
      currency: 'GBP',
      accounts: [accountId],
    });
    await insert(Notification, { user_id, message: 'Test' });
    const connection_id = await insert(AiProviderConnection, {
      user_id,
      provider: AiProvider.OPENAI,
      display_name: name,
      encrypted_token: 'test',
    });
    const agent_id = await insert(AiAgent, {
      user_id,
      connection_id,
      name,
      model_id: 'test',
    });
    const session_id = await insert(AiChatSession, {
      user_id,
      agent_id,
      title: name,
    });
    await insert(AiChatMessage, {
      user_id,
      session_id,
      role: 'user',
      content: 'Test',
    });
    await insert(BankConnection, { user_id, provider_id: 'nordigen' });
    // Soft-deleted rows must go too.
    await dataSource.getRepository(Account).softDelete({ id: accountId });
  };

  const insertUser = async (id: string) => {
    const expiresAt = new Date(Date.now() + 60_000);
    const updatedAt = new Date();
    await dataSource
      .getRepository(User)
      .insert({ id, email: `${id}@example.test`, name: 'Test' });
    await dataSource.getRepository(AuthSession).insert(
      ['web', 'mobile'].map((device) => ({
        id: randomUUID(),
        token: `${device}-${id}`,
        userId: id,
        expiresAt,
        updatedAt,
      })),
    );
    await dataSource.getRepository(AuthAccount).insert(
      ['credential', 'google'].map((providerId) => ({
        id: randomUUID(),
        accountId: id,
        providerId,
        userId: id,
        updatedAt,
      })),
    );
    await insertData(id);
    // A trigger adds the user's classification state.
    await dataSource.getRepository(DecisionConnection).insert({
      user_id: id,
      display_name: 'Test',
      base_url: 'https://example.test',
    });
  };

  /** Counts soft-deleted rows too: deletion must really remove them. */
  const records = async (id: string) => {
    const counts: Record<string, number> = {};
    const count = async <T extends ObjectLiteral>(
      entity: EntityTarget<T>,
      where: FindOptionsWhere<T>,
    ) => {
      const repository = dataSource.getRepository(entity);
      counts[repository.metadata.tableName] = await repository.count({
        where,
        withDeleted: true,
      });
    };
    await count(User, { id });
    for (const entity of [
      AuthAccount,
      AuthSession,
      CategorizationRule,
      SavingGoal,
    ]) {
      await count(entity as EntityTarget<{ userId: string }>, { userId: id });
    }
    for (const entity of [
      Account,
      AiAgent,
      AiChatMessage,
      AiChatSession,
      AiProviderConnection,
      BankConnection,
      Budget,
      Category,
      ClassificationState,
      ClassificationWork,
      DecisionConnection,
      Institution,
      Notification,
      Property,
      RegularPayment,
      TransactionSuggestion,
    ]) {
      await count(entity as EntityTarget<{ user_id: string }>, { user_id: id });
    }
    await count(Transaction, { id: In(transactionIds[id]) });
    await count(PropertyValuation, { propertyId: propertyIds[id] });
    await count(RuleCondition, { ruleId: In(ruleIds[id]) });
    return counts;
  };

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT),
      database: process.env.DATABASE_NAME,
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      entities: [
        Account,
        Property,
        PropertyValuation,
        AiAgent,
        AiChatMessage,
        AiChatSession,
        AiProviderConnection,
        AuthAccount,
        AuthSession,
        BankConnection,
        Budget,
        CategorizationRule,
        Category,
        ClassificationState,
        ClassificationWork,
        DecisionConnection,
        Institution,
        Notification,
        RegularPayment,
        RuleCondition,
        SavingGoal,
        Transaction,
        TransactionSuggestion,
        User,
      ],
    }).initialize();
    service = new UsersService(
      dataSource.getRepository(User),
      { clear } as unknown as ClassificationLimits,
      new EventEmitter2(),
    );
    await insertUser(userId);
    await insertUser(otherUserId);
  });

  afterAll(async () => {
    try {
      const users = dataSource.getRepository(User);
      for (const { id } of await users.findBy({
        id: In([userId, otherUserId]),
      })) {
        await service.removeUser(id);
      }
    } finally {
      await dataSource.destroy();
    }
  });

  it('removes the records of that user only, even without Redis', async () => {
    const before = await records(userId);
    expect(Object.values(before)).not.toContain(0);
    const other = await records(otherUserId);

    await service.removeUser(userId);

    expect(await service.findExistingIds([userId, otherUserId])).toEqual(
      new Set([otherUserId]),
    );
    expect(new Set(Object.values(await records(userId)))).toEqual(new Set([0]));
    expect(await records(otherUserId)).toEqual(other);
    expect(clear).toHaveBeenCalledExactlyOnceWith({ userId });
  });

  it('rejects data for a user that no longer exists', async () => {
    await expect(
      dataSource
        .getRepository(Notification)
        .insert({ user_id: randomUUID(), message: 'Test' }),
    ).rejects.toThrow('notifications_owner');
  });

  it('cascades from users to every table with an owner column', async () => {
    const tables: { table: string }[] = await dataSource.query(`
      SELECT c.table_name AS "table" FROM information_schema.columns c
      WHERE c.table_schema = 'public' AND c.column_name IN ('user_id', 'userId')
        AND NOT EXISTS (
          SELECT 1 FROM pg_constraint f JOIN pg_attribute a
            ON a.attrelid = f.conrelid AND a.attnum = ANY (f.conkey)
          WHERE f.contype = 'f' AND f.confdeltype = 'c'
            AND f.confrelid = 'users'::regclass
            AND f.conrelid = format('%I', c.table_name)::regclass
            AND a.attname = c.column_name)`);
    expect(tables).toEqual([]);
  });
});
