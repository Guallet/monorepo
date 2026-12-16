import { DataSource } from 'typeorm';
import { UserCredentialsService } from '../user-credentials/user-credentials.service';
import { ClassificationLimits } from './classification-limits.service';
import { DecisionConnectionsService } from './decision-connections.service';
import { DecisionConnection } from './entities/decision-connection.entity';
import { SafeHttpClient } from './http/safe-http-client';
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

  let saved: DecisionConnection | undefined;
  const http = { validate: vi.fn() };
  const client = { scores: vi.fn() };
  const manager = {
    query: vi.fn().mockResolvedValue([{ id: 'user-1' }]),
    findOne: vi.fn().mockResolvedValue({ revision: 3 }),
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
      getOne: vi.fn().mockResolvedValue({ ...existing }),
    })),
  };
  const db = {
    getRepository: vi.fn(() => repository),
    transaction: vi.fn((work: (m: typeof manager) => unknown) => work(manager)),
  } as unknown as DataSource;

  const service = new DecisionConnectionsService(
    db,
    {} as UserCredentialsService,
    http as unknown as SafeHttpClient,
    client as unknown as JevClient,
    { request: vi.fn() } as unknown as ClassificationLimits,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    saved = undefined;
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

  it('tests an active connection and saves it inactive when the test fails', async () => {
    client.scores.mockRejectedValueOnce(new Error('down'));

    await service.save({ userId: 'user-1', dto: {}, create: false });

    expect(client.scores).toHaveBeenCalledTimes(1);
    expect(saved?.is_active).toBe(false);
    expect(saved?.last_test_status).toBe('unavailable');
  });
});
