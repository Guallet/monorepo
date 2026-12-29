import { CategorizationRule as CategorizationRuleEntity } from './entities/categorization-rule.entity';
import {
  CategorizationRule,
  ConditionLogicType,
  OperatorType,
  TransactionFieldType,
} from './engine';

/** Maps a persisted rule (with its conditions loaded) to the engine model. */
export function toDomainRule(
  rule: CategorizationRuleEntity,
): CategorizationRule {
  return {
    id: rule.id,
    userId: rule.userId,
    name: rule.name,
    description: rule.description,
    conditions: (rule.conditions ?? []).map((c) => ({
      id: c.id,
      field: c.field as TransactionFieldType,
      operator: c.operator as OperatorType,
      value: c.value,
      order: c.order,
    })),
    conditionLogic: (rule.conditionLogic ?? 'and') as ConditionLogicType,
    resultCategoryId: rule.resultCategoryId,
    order: rule.order,
    isActive: rule.isActive,
  };
}
