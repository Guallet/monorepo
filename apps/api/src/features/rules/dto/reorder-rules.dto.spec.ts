import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ReorderConditionsDto, ReorderRulesDto } from './reorder-rules.dto';

describe('reorder DTOs', () => {
  it.each([
    [ReorderRulesDto, 'ruleIds'],
    [ReorderConditionsDto, 'conditionIds'],
  ])('%o needs at least one ID', (dto, property) => {
    const errors = (ids: string[]) =>
      validateSync(plainToInstance(dto as never, { [property]: ids }));

    expect(errors([])).toHaveLength(1);
    expect(errors(['id-1'])).toHaveLength(0);
  });
});
