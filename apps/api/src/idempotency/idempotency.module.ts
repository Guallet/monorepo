import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdempotencyKey } from './entities/idempotency-key.entity';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { IdempotencyStore } from './idempotency.store';

/**
 * `Idempotency-Key` support for token writes. The interceptor is global; it
 * runs after `ApiAuthGuard`, which identifies the caller.
 *
 * `AppModule` must import it after `ApiAuthModule`. Interceptors run in that
 * order, so `WriteOnlyResponseInterceptor` also filters replayed responses by
 * the scopes of the token that asks for them.
 */
@Module({
  imports: [TypeOrmModule.forFeature([IdempotencyKey])],
  providers: [
    IdempotencyStore,
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
  ],
})
export class IdempotencyModule {}
