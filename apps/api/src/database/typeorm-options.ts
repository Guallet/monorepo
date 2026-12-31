import { join } from 'node:path';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { DatabaseConfig } from '../configuration';

/** The connection of the running API. The CLI's is in `data-source.ts`. */
export const getTypeOrmOptions = (
  database: DatabaseConfig,
): TypeOrmModuleOptions => ({
  type: 'postgres',
  ...database,
  entities: [],
  autoLoadEntities: true,
  synchronize: false,
  migrations: [join(__dirname, 'migrations/**/*{.js,.ts}')],
  migrationsRun: true,
  migrationsTableName: 'migrations',
});
