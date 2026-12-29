import { MigrationInterface, QueryRunner } from 'typeorm';
import { institutions } from '../seeds/1798600000000-institutions';

export class SeedInstitutions1798600000000 implements MigrationInterface {
  name = 'SeedInstitutions1798600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Keep a shared institution that already has the name: accounts may use it.
    await queryRunner.query(
      `INSERT INTO "institutions" ("id", "name", "image_src", "countries")
       SELECT "seed".*
       FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[])
         AS "seed" ("id", "name", "image_src", "countries")
       WHERE NOT EXISTS (
         SELECT 1 FROM "institutions" "existing"
         WHERE "existing"."user_id" IS NULL
           AND "existing"."deleted_at" IS NULL
           AND lower("existing"."name") = lower("seed"."name")
       )
       ON CONFLICT ("id") DO NOTHING`,
      [
        institutions.map(([id]) => id),
        institutions.map(([, name]) => name),
        institutions.map(([, , imageSrc]) => imageSrc),
        institutions.map(([, , , countries]) => countries),
      ],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Institutions in use stay, so no account loses its bank.
    await queryRunner.query(
      `DELETE FROM "institutions"
       WHERE "id" = ANY($1::uuid[])
         AND NOT EXISTS (
           SELECT 1 FROM "accounts"
           WHERE "accounts"."institutionId" = "institutions"."id"
         )`,
      [institutions.map(([id]) => id)],
    );
  }
}
