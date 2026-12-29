/** Why the pattern of a "matches" condition can't be used. */
export type RulePatternProblem =
  | 'invalid_syntax'
  | 'too_long'
  | 'lookahead'
  | 'backreference'
  | 'repeat_limit'
  | 'unsupported';

export interface RuleConditionDto {
  id: string;
  field: string;
  operator: string;
  value: string;
  order: number;
  /** Such a condition never matches until its value is changed. */
  patternProblem: RulePatternProblem | null;
}

/** In the 400 response to creating or updating a rule. */
export interface RulePatternErrorDto {
  /** Position in the request's `conditions`. */
  conditionIndex: number;
  reason: RulePatternProblem;
}

export interface RuleDto {
  id: string;
  name: string;
  description: string | null;
  resultCategoryId: string;
  order: number;
  isActive: boolean;
  conditionLogic: 'and' | 'or';
  conditions: RuleConditionDto[];
}

export interface CreateConditionRequest {
  field: string;
  operator: string;
  value: string;
  order?: number;
}

export interface CreateRuleRequest {
  name: string;
  description?: string;
  resultCategoryId: string;
  conditions: CreateConditionRequest[];
  conditionLogic?: 'and' | 'or';
  order?: number;
  isActive?: boolean;
}

export interface UpdateRuleRequest {
  name?: string;
  description?: string;
  resultCategoryId?: string;
  conditions?: CreateConditionRequest[];
  conditionLogic?: 'and' | 'or';
  order?: number;
  isActive?: boolean;
}

export interface FieldOperatorDto {
  value: string;
  label: string;
}

export interface FieldDefinitionDto {
  name: string;
  label: string;
  type: string;
  operators: FieldOperatorDto[];
}

export interface FieldDefinitionsDto {
  fields: FieldDefinitionDto[];
}

export interface RuleEvaluationResultDto {
  categoryId: string | null;
  matchedRuleId: string | null;
}

export interface ReorderRulesRequest {
  ruleIds: string[];
}

export interface ReorderConditionsRequest {
  conditionIds: string[];
}
