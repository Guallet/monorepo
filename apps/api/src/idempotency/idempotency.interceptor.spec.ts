import {
  BadRequestException,
  CallHandler,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  HttpCode,
  HttpException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { lastValueFrom, of, throwError } from 'rxjs';
import { UserPrincipal } from 'src/auth/user-principal';
import {
  IDEMPOTENT_REPLAYED_HEADER,
  IdempotencyInterceptor,
  fingerprint,
} from './idempotency.interceptor';
import type { IdempotencyClaim, IdempotencyStore } from './idempotency.store';

class Handlers {
  create() {}
  @HttpCode(204)
  remove() {}
}

const OAUTH = new UserPrincipal('user-1', 'u@example.test', [], {
  type: 'oauth',
  clientId: 'client-1',
  scopes: ['accounts:write'],
});
const PAT = new UserPrincipal('user-1', 'u@example.test', [], {
  type: 'pat',
  keyId: 'key-1',
  scopes: ['accounts:write'],
});
const SESSION = new UserPrincipal('user-1', 'u@example.test');

const HELD = {
  caller: 'oauth:client-1:user-1',
  key: 'key-123',
  claimId: 'claim-1',
};

describe('IdempotencyInterceptor', () => {
  let claim: IdempotencyClaim;
  let store: {
    claim: ReturnType<typeof vi.fn>;
    complete: ReturnType<typeof vi.fn>;
    release: ReturnType<typeof vi.fn>;
  };
  let interceptor: IdempotencyInterceptor;

  beforeEach(() => {
    claim = { kind: 'claimed', held: HELD };
    store = {
      claim: vi.fn(async () => claim),
      complete: vi.fn(async () => undefined),
      release: vi.fn(async () => undefined),
    };
    interceptor = new IdempotencyInterceptor(
      store as unknown as IdempotencyStore,
      new Reflector(),
    );
  });

  const setup = ({
    method = 'POST',
    key = 'key-123' as string | null,
    principal = OAUTH as UserPrincipal | null,
    handler = 'create' as keyof Handlers,
    body = { name: 'Savings' } as unknown,
  } = {}) => {
    const headers: Record<string, string> = {};
    const request = {
      method,
      originalUrl: '/accounts',
      body,
      principal: principal ?? undefined,
      header: (name: string) =>
        name.toLowerCase() === 'idempotency-key'
          ? (key ?? undefined)
          : undefined,
    } as unknown as Request;
    const response = {
      setHeader: (name: string, value: string) => {
        headers[name] = value;
      },
    };
    const context = {
      getType: () => 'http',
      getHandler: () => Handlers.prototype[handler],
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ExecutionContext;
    return { context, headers, request };
  };

  const handlerReturning = (value: unknown) => {
    const handle = vi.fn(() => of(value));
    return { handle, next: { handle } as CallHandler };
  };

  const run = (context: ExecutionContext, next: CallHandler) =>
    lastValueFrom(interceptor.intercept(context, next));

  describe('passes through untouched', () => {
    it.each([
      ['without the header', { key: null }],
      ['for session requests', { principal: SESSION }],
      ['for anonymous requests', { principal: null }],
      ['for reads', { method: 'GET' }],
    ])('%s', async (_name, options) => {
      const { context } = setup(options);
      const { next, handle } = handlerReturning({ id: 'a' });

      await expect(run(context, next)).resolves.toEqual({ id: 'a' });
      expect(handle).toHaveBeenCalled();
      expect(store.claim).not.toHaveBeenCalled();
    });
  });

  it.each(['', 'has space', 'x'.repeat(256), 'naïve'])(
    'refuses the invalid key %j',
    (key) => {
      const { context } = setup({ key });
      const { next } = handlerReturning({});

      expect(() => interceptor.intercept(context, next)).toThrow(
        BadRequestException,
      );
    },
  );

  it('runs a new request and stores its response', async () => {
    const { context, request } = setup();
    const { next, handle } = handlerReturning({ id: 'acc-1' });

    await expect(run(context, next)).resolves.toEqual({ id: 'acc-1' });
    expect(handle).toHaveBeenCalledTimes(1);
    expect(store.claim).toHaveBeenCalledWith(
      'user-1',
      'oauth:client-1:user-1',
      'key-123',
      fingerprint(request, ['accounts:write']),
    );
    expect(store.complete).toHaveBeenCalledWith(HELD, {
      status: 201,
      body: { id: 'acc-1' },
    });
  });

  it('keeps personal token keys per token', async () => {
    const { context } = setup({ principal: PAT });

    await run(context, handlerReturning({}).next);
    expect(store.claim.mock.calls[0][1]).toBe('pat:key-1');
  });

  it('stores the status a handler declares', async () => {
    const { context } = setup({ method: 'DELETE', handler: 'remove' });

    await run(context, handlerReturning(undefined).next);
    expect(store.complete).toHaveBeenCalledWith(HELD, {
      status: 204,
      body: undefined,
    });
  });

  it('stores client errors, so a retry gets the same error', async () => {
    const { context } = setup();
    const error = new NotFoundException('Institution not found');
    const next = { handle: () => throwError(() => error) } as CallHandler;

    await expect(run(context, next)).rejects.toBe(error);
    expect(store.complete).toHaveBeenCalledWith(HELD, {
      status: 404,
      body: error.getResponse(),
    });
    expect(store.release).not.toHaveBeenCalled();
  });

  it.each([
    ['an unexpected error', new Error('database down')],
    ['a server error', new HttpException('Upstream failed', 502)],
    ['a missing scope', new ForbiddenException()],
    ['a conflict', new ConflictException('Has accounts')],
  ])('releases the key after %s, so a retry runs again', async (_n, error) => {
    const { context } = setup();
    const next = { handle: () => throwError(() => error) } as CallHandler;

    await expect(run(context, next)).rejects.toBe(error);
    expect(store.release).toHaveBeenCalledWith(HELD);
    expect(store.complete).not.toHaveBeenCalled();
  });

  it('keeps the key when a successful response cannot be stored', async () => {
    // Releasing it would let a retry repeat a write that succeeded.
    store.complete.mockRejectedValue(new Error('database down'));
    const { context } = setup();

    await expect(
      run(context, handlerReturning({ id: 'acc-1' }).next),
    ).resolves.toEqual({ id: 'acc-1' });
    expect(store.complete).toHaveBeenCalledTimes(3);
    expect(store.release).not.toHaveBeenCalled();
  });

  it('stores a successful response on a second attempt', async () => {
    store.complete.mockRejectedValueOnce(new Error('connection lost'));
    const { context } = setup();

    await run(context, handlerReturning({ id: 'acc-1' }).next);
    expect(store.complete).toHaveBeenCalledTimes(2);
  });

  it('keeps the original error when the key cannot be released', async () => {
    store.release.mockRejectedValue(new Error('database down'));
    const { context } = setup();
    const error = new Error('boom');
    const next = { handle: () => throwError(() => error) } as CallHandler;

    await expect(run(context, next)).rejects.toBe(error);
  });

  it('replays a completed response without running the handler', async () => {
    claim = {
      kind: 'replay',
      response: { status: 201, body: { id: 'acc-1' } },
    };
    const { context, headers } = setup();
    const { next, handle } = handlerReturning({ id: 'acc-2' });

    await expect(run(context, next)).resolves.toEqual({ id: 'acc-1' });
    expect(handle).not.toHaveBeenCalled();
    expect(headers[IDEMPOTENT_REPLAYED_HEADER]).toBe('true');
    expect(store.complete).not.toHaveBeenCalled();
  });

  it('replays a stored client error', async () => {
    const body = { statusCode: 404, message: 'Institution not found' };
    claim = { kind: 'replay', response: { status: 404, body } };
    const { context, headers } = setup();
    const { next, handle } = handlerReturning({});

    const error = await run(context, next).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpException);
    expect((error as HttpException).getStatus()).toBe(404);
    expect((error as HttpException).getResponse()).toEqual(body);
    expect(handle).not.toHaveBeenCalled();
    expect(headers[IDEMPOTENT_REPLAYED_HEADER]).toBe('true');
  });

  it.each([
    [0, '2'],
    [10_000, '10'],
    [120_000, '30'],
  ])('answers 409 while the first request runs (%i ms)', async (age, wait) => {
    vi.useFakeTimers({ now: 1_000_000, toFake: ['Date'] });
    onTestFinished(() => void vi.useRealTimers());
    claim = { kind: 'in_progress', startedAt: new Date(1_000_000 - age) };
    const { context, headers } = setup();
    const { next, handle } = handlerReturning({});

    await expect(run(context, next)).rejects.toBeInstanceOf(ConflictException);
    expect(headers['Retry-After']).toBe(wait);
    expect(handle).not.toHaveBeenCalled();
  });

  it('answers 422 when the key was used for another request', async () => {
    claim = { kind: 'mismatch' };
    const { context } = setup();
    const { next, handle } = handlerReturning({});

    await expect(run(context, next)).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(handle).not.toHaveBeenCalled();
  });
});

describe('fingerprint', () => {
  const request = (method: string, originalUrl: string, body: unknown) =>
    ({ method, originalUrl, body }) as Request;

  it('ignores the order of keys in the body', () => {
    expect(
      fingerprint(
        request('POST', '/accounts', { a: 1, b: { c: 2, d: 3 } }),
        [],
      ),
    ).toBe(
      fingerprint(
        request('post', '/accounts', { b: { d: 3, c: 2 }, a: 1 }),
        [],
      ),
    );
  });

  it.each([
    ['the method', request('PUT', '/accounts', { a: 1 })],
    ['the path', request('POST', '/institutions', { a: 1 })],
    ['the query', request('POST', '/accounts?x=1', { a: 1 })],
    ['the body', request('POST', '/accounts', { a: 2 })],
    ['array order', request('POST', '/accounts', { a: [2, 1] })],
  ])('changes with %s', (_name, other) => {
    expect(fingerprint(other, [])).not.toBe(
      fingerprint(request('POST', '/accounts', { a: 1 }), []),
    );
  });

  it('changes with the token scopes, but not with their order', () => {
    const same = request('POST', '/accounts', { a: 1 });
    const both = fingerprint(same, ['accounts:read', 'accounts:write']);

    expect(fingerprint(same, ['accounts:write', 'accounts:read'])).toBe(both);
    expect(fingerprint(same, ['accounts:write'])).not.toBe(both);
  });
});
