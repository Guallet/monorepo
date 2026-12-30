import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import type { AppConfig } from '../src/configuration';
import { UsersService } from '../src/features/users/users.service';

export type TestApp = INestApplication<Server>;

/**
 * Starts the whole application. Needs Redis and a migrated database. Use
 * `configure` for what `main.ts` sets up and the test relies on.
 */
export async function createTestApp(
  configure?: (app: TestApp) => void,
): Promise<TestApp> {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    // The application runs its migrations on start. TypeORM would load the
    // TypeScript files with Node instead of Vitest, which fails.
    .overrideProvider('TypeOrmModuleOptions')
    .useFactory({
      inject: [ConfigService],
      factory: (config: ConfigService<AppConfig>): TypeOrmModuleOptions => {
        const { ssl, ...connection } = config.get('database', { infer: true })!;
        return {
          type: 'postgres',
          ...connection,
          ssl: ssl ? { rejectUnauthorized: false } : false,
          autoLoadEntities: true,
        };
      },
    })
    .compile();
  const app = module.createNestApplication<TestApp>();
  configure?.(app);
  await app.init();
  return app;
}

/** Signs up a user. Send `cookie` with a request to make it as them. */
export async function signUp(app: TestApp) {
  const email = `${randomUUID()}@example.test`;
  const response = await request(app.getHttpServer())
    .post('/auth/sign-up/email')
    .send({ name: 'Test', email, password: randomUUID() })
    .expect(200);
  const { user } = response.body as { user: { id: string } };
  return {
    id: user.id,
    email,
    cookie: response
      .get('Set-Cookie')!
      .map((cookie) => cookie.split(';')[0])
      .join('; '),
    remove: () => app.get(UsersService).removeUser(user.id),
  };
}
