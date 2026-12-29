import { MigrationInterface, QueryRunner } from 'typeorm';
import { institutions } from '../seeds/1798600000000-institutions';

export class SeedInstitutions1798600000000 implements MigrationInterface {
  name = 'SeedInstitutions1798600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Which migration inserted a shared institution, so reverting one removes
    // only its own rows. Later seeds use this table too. It exists already when
    // an earlier revert kept institutions that accounts used.
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "institution_seeds" (
         "institution_id" uuid NOT NULL,
         "migration" text NOT NULL,
         CONSTRAINT "PK_institution_seeds" PRIMARY KEY ("institution_id"),
         CONSTRAINT "institution_seeds_institution" FOREIGN KEY ("institution_id")
           REFERENCES "institutions"("id") ON DELETE CASCADE
       )`,
    );
    // Keep a shared institution that already has the name: accounts may use it.
    await queryRunner.query(
      `WITH "inserted" AS (
         INSERT INTO "institutions" ("id", "name", "image_src", "countries")
         SELECT "seed".*
         FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[])
           AS "seed" ("id", "name", "image_src", "countries")
         WHERE NOT EXISTS (
           SELECT 1 FROM "institutions" "existing"
           WHERE "existing"."user_id" IS NULL
             AND "existing"."deleted_at" IS NULL
             AND lower("existing"."name") = lower("seed"."name")
         )
         ON CONFLICT ("id") DO NOTHING
         RETURNING "id"
       )
       INSERT INTO "institution_seeds" ("institution_id", "migration")
       SELECT "id", $5 FROM "inserted"`,
      [
        institutions.map(([id]) => id),
        institutions.map(([, name]) => name),
        institutions.map(([, , imageSrc]) => imageSrc),
        institutions.map(([, , , countries]) => countries),
        this.name,
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const query = queryRunner.manager.createQueryBuilder();
    const inserted = query
      .subQuery()
      .select('"seed"."institution_id"')
      .from('institution_seeds', 'seed')
      .where('"seed"."migration" = :migration');
    // Soft-deleted accounts still refer to their institution.
    const accounts = query
      .subQuery()
      .select('1')
      .from('accounts', 'account')
      .withDeleted()
      .where('"account"."institutionId" = "institutions"."id"');
    await query
      .delete()
      .from('institutions')
      .where(`"institutions"."id" IN ${inserted.getQuery()}`)
      .andWhere('"institutions"."user_id" IS NULL')
      .andWhere(`NOT EXISTS ${accounts.getQuery()}`)
      .setParameters({ migration: this.name })
      .execute();

    // The kept rows stay recorded, so a later revert can still remove them.
    const kept = await queryRunner.query(
      `SELECT 1 FROM "institution_seeds" LIMIT 1`,
    );
    if (kept.length === 0)
      await queryRunner.query(`DROP TABLE "institution_seeds"`);
  }
}
