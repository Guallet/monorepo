import { MigrationInterface, QueryRunner } from 'typeorm';

const SAME_VALUE_NOTE = {
  en: 'Check this property: another of your mortgages had the same property value. If both are loans on one home, delete one of the two properties and link both mortgages to the other. If they are different homes, you can delete this note.',
  es: 'Revisa esta propiedad: otra de tus hipotecas tenía el mismo valor de la vivienda. Si las dos son préstamos sobre una misma casa, elimina una de las dos propiedades y vincula ambas hipotecas a la otra. Si son casas distintas, puedes borrar esta nota.',
};

/**
 * Adds properties. Mortgage accounts used to hold the property's value: each
 * one above zero becomes a property, linked to its mortgage and valued today,
 * because the day of the old value is not known.
 *
 * Mortgages of a user with the same value can be loans on one home, or on two
 * homes worth the same. Nothing stored tells which, so none are merged: each
 * keeps its own property, with a note that asks the user to check. Until they
 * do, one home with two loans counts twice in the net worth.
 */
export class AddProperties1798622142670 implements MigrationInterface {
  name = 'AddProperties1798622142670';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "property_valuations" ("created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" uuid NOT NULL, "date" date NOT NULL, "amount" numeric NOT NULL, "currency" text NOT NULL, CONSTRAINT "UQ_490a58c8350bc522b4452757328" UNIQUE ("propertyId", "date"), CONSTRAINT "PK_4b849abc4f75fba7f82e3fd0923" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "properties" ("created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, "id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" character varying NOT NULL, "name" text NOT NULL, "address" text, "notes" text, "purchase_date" date, "purchase_price_amount" numeric, "purchase_price_currency" text, "purchase_costs_amount" numeric, "purchase_costs_currency" text, "sale_date" date, "sale_price_amount" numeric, "sale_price_currency" text, CONSTRAINT "PK_2d83bfa0b9fcd45dee1785af44d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cea2dfaff2198bf6a43447f705" ON "properties"  ("user_id") `,
    );
    await queryRunner.query(`ALTER TABLE "accounts" ADD "propertyId" uuid`);
    await queryRunner.query(
      `CREATE INDEX "IDX_7fa84fa4f0dd1f29888ca24a22" ON "accounts"  ("propertyId") `,
    );
    // Accounts whose user is gone are left alone: properties need an owner.
    await queryRunner.query(`UPDATE "accounts" SET "propertyId" = uuid_generate_v4()
          WHERE "type" = 'mortgage'
            AND "deleted_at" IS NULL
            AND CASE WHEN jsonb_typeof("properties"->'propertyValue') = 'number'
              THEN ("properties"->>'propertyValue')::numeric > 0 ELSE false END
            AND EXISTS (SELECT 1 FROM "users" WHERE "users"."id" = "accounts"."user_id")`);
    await queryRunner.query(
      `INSERT INTO "properties" ("id", "user_id", "name", "notes")
          SELECT "accounts"."propertyId", "accounts"."user_id", "accounts"."name",
            CASE WHEN count(*) OVER (
                PARTITION BY "accounts"."user_id", upper("accounts"."currency"), ("accounts"."properties"->>'propertyValue')::numeric
              ) > 1 THEN CASE WHEN "users"."language" LIKE 'es%' THEN $2 ELSE $1 END END
          FROM "accounts" JOIN "users" ON "users"."id" = "accounts"."user_id"
          WHERE "accounts"."propertyId" IS NOT NULL`,
      [SAME_VALUE_NOTE.en, SAME_VALUE_NOTE.es],
    );
    await queryRunner.query(`INSERT INTO "property_valuations" ("propertyId", "date", "amount", "currency")
          SELECT "propertyId", CURRENT_DATE, ("properties"->>'propertyValue')::numeric, upper("currency")
          FROM "accounts" WHERE "propertyId" IS NOT NULL`);
    await queryRunner.query(`UPDATE "accounts" SET "properties" = "properties" - 'propertyValue'
          WHERE jsonb_typeof("properties") = 'object' AND "properties" ? 'propertyValue'`);
    await queryRunner.query(
      `ALTER TABLE "property_valuations" ADD CONSTRAINT "FK_53bce33d41ce8dc561bd45ca96f" FOREIGN KEY ("propertyId") REFERENCES "properties"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "properties" ADD CONSTRAINT "properties_owner" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "accounts" ADD CONSTRAINT "FK_7fa84fa4f0dd1f29888ca24a225" FOREIGN KEY ("propertyId") REFERENCES "properties"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The latest valuation goes back to the mortgages. The old value was in the
    // account's currency, which a bank sync can have changed since: an amount in
    // another currency is left out.
    await queryRunner.query(`UPDATE "accounts"
          SET "properties" = CASE WHEN jsonb_typeof("accounts"."properties") = 'object'
              THEN "accounts"."properties" ELSE '{}'::jsonb END
            || jsonb_build_object('propertyValue', "latest"."amount")
          FROM (
            SELECT DISTINCT ON ("propertyId") "propertyId", "amount", "currency"
            FROM "property_valuations" ORDER BY "propertyId", "date" DESC
          ) "latest"
          WHERE "latest"."propertyId" = "accounts"."propertyId"
            AND "latest"."currency" = upper("accounts"."currency")`);
    await queryRunner.query(
      `ALTER TABLE "accounts" DROP CONSTRAINT "FK_7fa84fa4f0dd1f29888ca24a225"`,
    );
    await queryRunner.query(
      `ALTER TABLE "properties" DROP CONSTRAINT "properties_owner"`,
    );
    await queryRunner.query(
      `ALTER TABLE "property_valuations" DROP CONSTRAINT "FK_53bce33d41ce8dc561bd45ca96f"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7fa84fa4f0dd1f29888ca24a22"`,
    );
    await queryRunner.query(`ALTER TABLE "accounts" DROP COLUMN "propertyId"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cea2dfaff2198bf6a43447f705"`,
    );
    await queryRunner.query(`DROP TABLE "properties"`);
    await queryRunner.query(`DROP TABLE "property_valuations"`);
  }
}
