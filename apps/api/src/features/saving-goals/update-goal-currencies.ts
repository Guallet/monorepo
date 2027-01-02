import type { EntityManager } from 'typeorm';

/**
 * Gives each goal the currency of its accounts, when they all share another
 * one. A goal whose accounts mix currencies keeps its own.
 *
 * Call it in the transaction that changed or deleted an account, with the goals
 * already locked: two changes at once would not see each other's account.
 */
export async function updateGoalCurrencies(
  manager: EntityManager,
  goalIds: string[],
): Promise<void> {
  if (goalIds.length === 0) return;
  await manager.query(
    `UPDATE "saving_goals" "goal" SET "currency" = "linked"."currency"
     FROM (
       SELECT "saving_goals"."id", min(upper("account"."currency")) AS "currency"
       FROM "saving_goals"
       JOIN "accounts" "account" ON "account"."user_id" = "saving_goals"."userId"
         AND "account"."deleted_at" IS NULL
         AND "account"."id"::text = ANY(string_to_array(lower("saving_goals"."accounts"), ','))
       WHERE "saving_goals"."id" = ANY($1)
       GROUP BY "saving_goals"."id"
       HAVING count(DISTINCT upper("account"."currency")) = 1
     ) "linked"
     WHERE "goal"."id" = "linked"."id"
       AND "goal"."currency" <> "linked"."currency"`,
    [goalIds],
  );
}
