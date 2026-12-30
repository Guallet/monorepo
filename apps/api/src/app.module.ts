import { MiddlewareConsumer, Module, RequestMethod } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { AccountsModule } from './features/accounts/accounts.module';
import { InstitutionsModule } from './features/institutions/institutions.module';
import { HttpLoggerMiddleware } from './middleware/http-logger.middleware';
import { CategoriesModule } from './features/categories/categories.module';
import { TransactionsModule } from './features/transactions/transactions.module';
import { RulesModule } from './features/rules/rules.module';
import { ReportsModule } from './features/reports/reports.module';
import { UsersModule } from './features/users/users.module';
import configuration, { AppConfig, environmentSchema } from './configuration';
import { BudgetsModule } from './features/budgets/budgets.module';
import { WebhooksModule } from './features/webhooks/webhooks.module';
import { PropertiesModule } from './features/properties/properties.module';
import { SavingGoalsModule } from './features/saving-goals/saving-goals.module';
import { RegularPaymentsModule } from './features/regular-payments/regular-payments.module';
import { DataImporterModule } from './features/data-importer/data-importer.module';
import { DataExporterModule } from './features/data-exporter/data-exporter.module';
import { EmailModule } from './features/email/email.module';
import { NotificationsModule } from './features/notifications/notifications.module';
import { ClassificationModule } from './features/classification/classification.module';
import { AiModule } from './features/ai/ai.module';
import { McpModule } from './features/mcp/mcp.module';
import { BullModule } from '@nestjs/bullmq';
import { HealthModule } from './features/health/health.module';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import { createAuth } from './auth/better-auth';
import { EventEmitterModule, EventEmitter2 } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { OAuthDiscoveryController } from './auth/oauth-discovery.controller';
import { ApiAuthModule } from './auth/api-auth.module';
import { IdempotencyModule } from './idempotency/idempotency.module';
import { PersonalTokensModule } from './features/personal-tokens/personal-tokens.module';
import { DeveloperAppsModule } from './features/developer-apps/developer-apps.module';
import { ConnectedAppsModule } from './features/connected-apps/connected-apps.module';
import { ObserveModule } from './observe';
import { OpenbankingModule } from './features/openbanking/openbanking.module';
import { DataSource } from 'typeorm';

@Module({
  imports: [
    // CONFIG AND ENVIRONMENT
    ConfigModule.forRoot({
      isGlobal: true,
      // envFilePath: ['.env.local', '.env'],
      load: [configuration],
      cache: true,
      validationSchema: environmentSchema,
    }),
    // LOGGING
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig>) => {
        return {
          exclude: [{ method: RequestMethod.POST, path: '/graphql' }],
          pinoHttp: {
            autoLogging: false,
            level: config.get('logging', { infer: true })?.level,
            redact: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.headers["x-guallet-internal-key"]',
              'req.headers["x-guallet-access-token"]',
              'req.body.apiKey',
              'req.body.headerValue',
              'req.body.clientId',
              'req.body.clientSecret',
              'req.body.secretId',
              'req.body.secretKey',
              'req.body.credentials',
            ],
            transport: {
              targets: [
                {
                  target: 'pino-pretty',
                },
              ],
            },
          },
        };
      },
    }),
    // DATABASE
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppConfig>) => {
        const dbConfig = configService.get('database', { infer: true })!;
        return {
          type: 'postgres',
          host: dbConfig.host,
          port: dbConfig.port,
          username: dbConfig.username,
          password: dbConfig.password,
          database: dbConfig.database,
          entities: [],
          autoLoadEntities: true,
          synchronize: false,
          migrations: [__dirname + '/database/migrations/**/*{.js,.ts}'],
          migrationsRun: true,
          migrationsTableName: 'migrations',
          ssl: dbConfig.ssl ? { rejectUnauthorized: false } : false,
        };
      },
    }),
    // EVENTS
    EventEmitterModule.forRoot(),
    // RATE LIMITING
    // No APP_GUARD is registered: throttling is opt-in per controller via
    // @UseGuards(ThrottlerGuard). This default applies where the guard is used.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 60 }]),
    // OBSERVABILITY
    ObserveModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppConfig>) => {
        const observeConfig = configService.getOrThrow('observe');

        return {
          appKey: observeConfig.appKey,
          appSecret: observeConfig.appSecret,
          serviceId: observeConfig.serviceId,
          serviceVersion: observeConfig.serviceVersion,
        };
      },
    }),
    // AUTHENTICATION VIA BETTER-AUTH
    AuthModule.forRootAsync({
      // ApiAuthGuard (ApiAuthModule) replaces the library's global guard: it
      // also accepts OAuth access tokens on endpoints marked @ApiScopes. The
      // library reads this flag here, not from the factory's result.
      disableGlobalAuthGuard: true,
      imports: [ConfigModule, EmailModule],
      // Wait for TypeORM migrations before Better Auth checks its schema.
      inject: [ConfigService, EventEmitter2, DataSource],
      useFactory: (
        configService: ConfigService<AppConfig>,
        eventEmitter: EventEmitter2,
      ) => {
        const database = configService.get('database', { infer: true })!;
        const authConfig = configService.get('auth', { infer: true })!;

        return {
          auth: createAuth({
            databaseConfig: database,
            authConfig: authConfig,
            eventEmitter: eventEmitter,
          }),
        };
      },
    }),
    // CRON
    ScheduleModule.forRoot(),
    // REDIS / BULL
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService<AppConfig>) => {
        const redisConfig = configService.get('redis', { infer: true })!;
        return {
          connection: {
            host: redisConfig.host,
            port: redisConfig.port,
            password: redisConfig.password,
          },
        };
      },
    }),
    // AUTHENTICATION GUARD (sessions and OAuth access tokens)
    ApiAuthModule,
    // After ApiAuthModule, so that replayed responses are filtered by scope.
    IdempotencyModule,
    // APP MODULES
    UsersModule,
    PersonalTokensModule,
    DeveloperAppsModule,
    ConnectedAppsModule,
    InstitutionsModule,
    AccountsModule,
    CategoriesModule,
    TransactionsModule,
    RulesModule,
    ReportsModule,
    BudgetsModule,
    WebhooksModule,
    SavingGoalsModule,
    PropertiesModule,
    DataImporterModule,
    DataExporterModule,
    EmailModule,
    NotificationsModule,
    RegularPaymentsModule,
    AiModule,
    OpenbankingModule,
    ClassificationModule,
    McpModule,
    HealthModule,
  ],
  controllers: [AppController, OAuthDiscoveryController],
  providers: [],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(HttpLoggerMiddleware)
      .exclude({ path: '/graphql', method: RequestMethod.POST })
      .forRoutes('*');
  }
}
