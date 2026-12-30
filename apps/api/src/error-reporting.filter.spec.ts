import {
  BadGatewayException,
  Controller,
  Get,
  INestApplication,
  Module,
  NotFoundException,
} from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import * as Sentry from '@sentry/nestjs';
import type { ErrorEvent } from '@sentry/nestjs';
import type { Server } from 'node:http';
import request from 'supertest';
import {
  InsufficientScopeException,
  InsufficientScopeFilter,
} from './auth/insufficient-scope.filter';
import { ErrorReportingFilter } from './error-reporting.filter';
import { buildSentryOptions } from './sentry-options';
import { ExpectedUnavailableException } from './utils/expected-unavailable.exception';

@Controller()
class FailingController {
  @Get('bug')
  bug() {
    throw new Error('a bug');
  }

  @Get('provider')
  provider() {
    throw new BadGatewayException('provider failed');
  }

  @Get('disabled')
  disabled() {
    throw new ExpectedUnavailableException('turned off');
  }

  @Get('missing')
  missing() {
    throw new NotFoundException();
  }

  @Get('scope')
  scope() {
    throw new InsufficientScopeException('no scope', ['accounts:read']);
  }
}

// Registered in an imported module, as in AppModule.
@Module({
  providers: [{ provide: APP_FILTER, useClass: InsufficientScopeFilter }],
})
class AuthModule {}

describe('ErrorReportingFilter', () => {
  let app: INestApplication<Server>;
  const events: ErrorEvent[] = [];

  beforeAll(async () => {
    Sentry.init({
      ...buildSentryOptions({ SENTRY_DSN: 'https://key@sentry.test/1' }),
      beforeSend: (event) => {
        events.push(event);
        return null;
      },
    });
    const module = await Test.createTestingModule({
      imports: [AuthModule],
      controllers: [FailingController],
      providers: [{ provide: APP_FILTER, useClass: ErrorReportingFilter }],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });

  afterEach(async () => {
    await Sentry.flush();
    events.length = 0;
  });

  afterAll(async () => {
    await app.close();
    await Sentry.close();
  });

  const reported = async () => {
    await Sentry.flush();
    return events.map((event) => event.exception?.values?.[0]?.value);
  };

  it.each([
    ['/bug', 500, 'a bug'],
    ['/provider', 502, 'provider failed'],
  ])('reports %s once and answers %i', async (path, status, message) => {
    await request(app.getHttpServer()).get(path).expect(status);

    expect(await reported()).toEqual([message]);
  });

  it('does not tell the client what a bug was', async () => {
    const response = await request(app.getHttpServer()).get('/bug');

    expect(response.body).toEqual({
      statusCode: 500,
      message: 'Internal server error',
    });
  });

  it('does not report errors of the client', async () => {
    await request(app.getHttpServer()).get('/missing').expect(404);

    expect(await reported()).toEqual([]);
  });

  it('answers an expected 503 without reporting it', async () => {
    const response = await request(app.getHttpServer())
      .get('/disabled')
      .expect(503);

    expect(response.body).toEqual({
      statusCode: 503,
      error: 'Service Unavailable',
      message: 'turned off',
    });
    expect(await reported()).toEqual([]);
  });

  it('leaves errors with a filter of their own to it', async () => {
    const response = await request(app.getHttpServer())
      .get('/scope')
      .expect(403);

    expect(response.headers['www-authenticate']).toContain('accounts:read');
    expect(await reported()).toEqual([]);
  });
});
