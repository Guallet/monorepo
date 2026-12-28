import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { Repository } from 'typeorm';
import { Category } from '../src/features/categories/entities/category.entity';
import {
  MAX_CONDITIONS_PER_RULE,
  MAX_RULES_PER_USER,
  TOO_MANY_CONDITIONS_MESSAGE,
  TOO_MANY_RULES_MESSAGE,
} from '../src/features/rules/constants';
import { CategorizationRule } from '../src/features/rules/entities/categorization-rule.entity';
import { createTestApp, signUp, type TestApp } from './test-app';

describe('Rules (e2e)', () => {
  let app: TestApp;
  let user: Awaited<ReturnType<typeof signUp>>;
  let rules: Repository<CategorizationRule>;

  beforeAll(async () => {
    app = await createTestApp();
    user = await signUp(app);
    rules = app.get(getRepositoryToken(CategorizationRule));
  });

  afterAll(async () => {
    await user?.remove();
    await app?.close();
  });

  it('POST /rules should return 400 when user has too many rules', async () => {
    const { id: resultCategoryId } = await app
      .get<Repository<Category>>(getRepositoryToken(Category))
      .findOneByOrFail({ user_id: user.id });
    await rules.insert(
      Array.from({ length: MAX_RULES_PER_USER }, (_, order) => ({
        userId: user.id,
        name: `Rule ${order}`,
        resultCategoryId,
        order,
      })),
    );

    const { body } = await request(app.getHttpServer())
      .post('/rules')
      .set('Cookie', user.cookie)
      .send({
        name: 'New Rule',
        resultCategoryId,
        conditions: [
          { field: 'description', operator: 'contains', value: 'x', order: 0 },
        ],
      })
      .expect(400);

    expect(body).toMatchObject({ message: TOO_MANY_RULES_MESSAGE });
    expect(await rules.countBy({ userId: user.id })).toBe(MAX_RULES_PER_USER);
  });

  it('GET /rules/limits should return limits and messages', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/rules/limits')
      .set('Cookie', user.cookie)
      .expect(200);

    expect(body).toEqual({
      maxConditionsPerRule: MAX_CONDITIONS_PER_RULE,
      maxRulesPerUser: MAX_RULES_PER_USER,
      tooManyConditionsMessage: TOO_MANY_CONDITIONS_MESSAGE,
      tooManyRulesMessage: TOO_MANY_RULES_MESSAGE,
    });
  });

  it('GET /rules/limits should return 401 without signing in', async () => {
    await request(app.getHttpServer()).get('/rules/limits').expect(401);
  });
});
