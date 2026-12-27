import type { TransactionsService } from '../transactions/transactions.service';
import type { CategorizationRule } from './entities/categorization-rule.entity';
import { RulesController } from './rules.controller';
import type { RulesService } from './rules.service';
import { UserPrincipal } from 'src/auth/user-principal';

describe('RulesController', () => {
  it('answers a reorder with the submitted rules only, whoever asks', async () => {
    const rules = ['rule-2', 'rule-1', 'rule-3'].map((id) => ({
      id,
      conditions: [],
    })) as unknown as CategorizationRule[];
    const controller = new RulesController(
      { reorderRules: async () => rules } as unknown as RulesService,
      {} as TransactionsService,
    );

    const result = await controller.reorderRules(
      new UserPrincipal('user-1', 'u@example.test'),
      { ruleIds: ['rule-2', 'rule-1'] },
    );

    expect(result.map(({ id }) => id)).toEqual(['rule-2', 'rule-1']);
  });
});
