import { BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UserCredentialsService } from '../user-credentials/user-credentials.service';
import { ClassificationLimits } from './classification-limits.service';
import { DecisionConnectionsService } from './decision-connections.service';
import { DecisionConnection } from './entities/decision-connection.entity';
import { ClassificationWork } from './entities/classification-work.entity';
import { DecisionError, SafeHttpClient } from './http/safe-http-client';
import { JevClient } from './jev-client.service';

describe('DecisionConnectionsService.save', () => {
  const existing = {
    id: 'connection-1',
    user_id: 'user-1',
    display_name: 'Service',
    base_url: 'https://decisions.example.com/v1',
    model: 'jev-latest',
    auth_type: 'none',
    auth_header_name: null,
    encrypted_credentials: null,
    credential_hint: null,
    revision: 3,
    min_confidence: 0.7,
    min_margin: 0.1,
    send_notes: false,
    is_active: true,
    last_test_status: 'ok',
    last_test_at: new Date('2026-12-01T00:00:00Z'),
  } as DecisionConnection;

  let stored: DecisionConnection = existing;
  let saved: DecisionConnection | undefined;
  let encryptions = 0;
  // Each encryption is unique, like a real cipher with a random IV.
  const cipher = {
    encrypt: vi.fn((plain: string) => `${++encryptions}|${plain}`),
    decrypt: vi.fn((sealed: string) => sealed.slice(sealed.indexOf('|') + 1)),
  };
  const http = { validate: vi.fn() };
  const client = { scores: vi.fn() };
  const manager = {
    query: vi.fn().mockResolvedValue([{ id: 'user-1' }]),
    findOne: vi.fn(() => Promise.resolve({ ...stored })),
    delete: vi.fn(),
    update: vi.fn(),
    save: vi.fn((entity: DecisionConnection) => {
      saved = entity;
      return Promise.resolve(entity);
    }),
  };
  const repository = {
    create: vi.fn((value: DecisionConnection) => ({ ...value })),
    createQueryBuilder: vi.fn(() => ({
      where: vi.fn().mockReturnThis(),
      addSelect: vi.fn().mockReturnThis(),
      getOne: vi.fn(() => Promise.resolve({ ...stored })),
    })),
  };
  const db = {
    getRepository: vi.fn(() => repository),
    transaction: vi.fn((work: (m: typeof manager) => unknown) => work(manager)),
  } as unknown as DataSource;

  const service = new DecisionConnectionsService(
    db,
    cipher as unknown as UserCredentialsService,
    http as unknown as SafeHttpClient,
    client as unknown as JevClient,
    {
      request: vi.fn(),
      clear: vi.fn().mockResolvedValue(undefined),
    } as unknown as ClassificationLimits,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    saved = undefined;
    stored = existing;
  });

  it('pauses without contacting or resolving the service', async () => {
    await service.save({
      userId: 'user-1',
      dto: { isActive: false },
      create: false,
    });

    expect(http.validate).not.toHaveBeenCalled();
    expect(client.scores).not.toHaveBeenCalled();
    expect(saved?.is_active).toBe(false);
    expect(saved?.last_test_status).toBe('ok');
  });

  it('clears the stale test result when a paused connection changes address', async () => {
    await service.save({
      userId: 'user-1',
      dto: { isActive: false, baseUrl: 'https://other.example.com/v1' },
      create: false,
    });

    expect(http.validate).toHaveBeenCalledWith('https://other.example.com/v1');
    expect(client.scores).not.toHaveBeenCalled();
    expect(saved?.last_test_status).toBeNull();
    expect(saved?.last_test_at).toBeNull();
  });

  it('closes queued work when the connection is removed', async () => {
    await service.remove({ userId: 'user-1' });

    expect(manager.delete).toHaveBeenCalledWith(DecisionConnection, {
      user_id: 'user-1',
    });
    expect(manager.update).toHaveBeenCalledWith(
      ClassificationWork,
      { user_id: 'user-1', status: 'queued' },
      { status: 'skipped', error_code: 'connection_removed' },
    );
  });

  it('refuses a stale save after a concurrent pause', async () => {
    manager.findOne.mockResolvedValueOnce({ ...existing, is_active: false });

    await expect(
      service.save({
        userId: 'user-1',
        dto: { displayName: 'Renamed' },
        create: false,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('keeps an active connection on when the service is briefly unavailable', async () => {
    client.scores.mockRejectedValueOnce(new Error('down'));

    await service.save({ userId: 'user-1', dto: {}, create: false });

    expect(client.scores).toHaveBeenCalledTimes(1);
    expect(saved?.is_active).toBe(true);
    expect(saved?.last_test_status).toBe('unavailable');
  });

  it('pauses the connection when the service rejects its credentials', async () => {
    client.scores.mockRejectedValueOnce(new DecisionError('auth'));

    await service.save({ userId: 'user-1', dto: {}, create: false });

    expect(saved?.is_active).toBe(false);
    expect(saved?.last_test_status).toBe('auth');
  });

  describe('with a saved secret', () => {
    const sealed = '7|{"apiKey":"secret-key"}';
    beforeEach(() => {
      stored = {
        ...existing,
        auth_type: 'bearer',
        encrypted_credentials: sealed,
        credential_hint: '-key',
      } as DecisionConnection;
    });

    it('keeps the ciphertext when credentials do not change', async () => {
      await service.save({
        userId: 'user-1',
        dto: { displayName: 'Renamed' },
        create: false,
      });

      expect(saved?.encrypted_credentials).toBe(sealed);
      expect(cipher.encrypt).not.toHaveBeenCalled();
    });

    it('re-encrypts when the secret changes', async () => {
      await service.save({
        userId: 'user-1',
        dto: { apiKey: 'new-secret' },
        create: false,
      });

      expect(saved?.encrypted_credentials).not.toBe(sealed);
      expect(saved?.credential_hint).toBe('cret');
    });

    it('never sends the saved secret to a new address', async () => {
      await expect(
        service.save({
          userId: 'user-1',
          dto: { baseUrl: 'https://elsewhere.example.com/v1' },
          create: false,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(client.scores).not.toHaveBeenCalled();
    });

    it('lets a draft test of the same address use the saved secret', async () => {
      client.scores.mockResolvedValueOnce({});

      const result = await service.test({
        userId: 'user-1',
        dto: {
          displayName: 'Service',
          baseUrl: existing.base_url,
          authType: 'bearer',
          model: 'other-model',
        },
      });

      expect(result).toEqual({ ok: true, status: 'ok' });
      expect(client.scores.mock.calls[0][1]).toEqual({ apiKey: 'secret-key' });
    });
  });
});
