import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UserCredentialsService } from 'src/features/user-credentials/user-credentials.service';
import { DecisionConnection } from './entities/decision-connection.entity';
import { ClassificationWork } from './entities/classification-work.entity';
import {
  CreateDecisionConnectionDto,
  UpdateDecisionConnectionDto,
  DecisionConnectionDto,
} from './dto/classification.dto';
import { JevClient, Credentials, authHeaders } from './jev-client.service';
import { DecisionError, SafeHttpClient } from './http/safe-http-client';
import { ClassificationLimits } from './classification-limits.service';

/** Test results that mean the connection cannot work until the user fixes it. */
export const PAUSING_FAILURES = new Set(['auth', 'blocked', 'protocol']);

@Injectable()
export class DecisionConnectionsService {
  constructor(
    private readonly db: DataSource,
    private readonly cipher: UserCredentialsService,
    private readonly http: SafeHttpClient,
    private readonly client: JevClient,
    private readonly limits: ClassificationLimits,
  ) {}
  get({ userId, secrets = false }: { userId: string; secrets?: boolean }) {
    const query = this.db
      .getRepository(DecisionConnection)
      .createQueryBuilder('connection')
      .where('connection.user_id = :userId', { userId });
    if (secrets) query.addSelect('connection.encrypted_credentials');
    return query.getOne();
  }
  toDto(c: DecisionConnection): DecisionConnectionDto {
    return {
      id: c.id,
      displayName: c.display_name,
      baseUrl: c.base_url,
      model: c.model,
      authType: c.auth_type,
      authHeaderName: c.auth_header_name,
      hasCredentials: c.credential_hint !== null,
      credentialHint: c.credential_hint,
      minConfidence: c.min_confidence,
      minMargin: c.min_margin,
      sendNotes: c.send_notes,
      isActive: c.is_active,
      lastTestStatus: c.last_test_status,
      lastTestAt: c.last_test_at,
    };
  }
  credentials(c: DecisionConnection): Credentials {
    return c.encrypted_credentials
      ? (JSON.parse(
          this.cipher.decrypt(c.encrypted_credentials),
        ) as Credentials)
      : {};
  }
  /**
   * Builds the connection to save or test from the request and the stored one.
   *
   * A stored secret is reused only for the same address and authentication
   * type, so a stale or altered form cannot send it to another destination.
   * Unchanged credentials keep their ciphertext: re-encrypting with a fresh IV
   * would look like a configuration change and supersede pending suggestions.
   */
  private merge(
    userId: string,
    dto: CreateDecisionConnectionDto | UpdateDecisionConnectionDto,
    existing?: DecisionConnection | null,
  ) {
    const c = this.db.getRepository(DecisionConnection).create({
      ...existing,
      user_id: userId,
      display_name: dto.displayName ?? existing?.display_name,
      base_url: dto.baseUrl ?? existing?.base_url,
      model: dto.model ?? existing?.model ?? 'jev-latest',
      auth_type: dto.authType ?? existing?.auth_type ?? 'none',
      auth_header_name:
        dto.authHeaderName ?? existing?.auth_header_name ?? null,
      min_confidence: dto.minConfidence ?? existing?.min_confidence ?? 0.7,
      min_margin: dto.minMargin ?? existing?.min_margin ?? 0.1,
      send_notes: dto.sendNotes ?? existing?.send_notes ?? false,
      is_active: dto.isActive ?? existing?.is_active ?? true,
    });
    const reusable =
      existing &&
      c.auth_type === existing.auth_type &&
      c.base_url === existing.base_url;
    const stored: Credentials = reusable ? this.credentials(existing) : {};
    const credentials: Credentials = { ...stored };
    for (const key of [
      'apiKey',
      'headerValue',
      'clientId',
      'clientSecret',
    ] as const)
      if (dto[key] !== undefined) credentials[key] = dto[key] || undefined;
    if (c.auth_type === 'none') {
      c.encrypted_credentials = null;
      c.credential_hint = null;
      return c;
    }
    authHeaders(c, credentials);
    if (
      !reusable ||
      JSON.stringify(credentials) !== JSON.stringify(stored) ||
      !existing?.encrypted_credentials
    )
      c.encrypted_credentials = this.cipher.encrypt(
        JSON.stringify(credentials),
      );
    const credentialsByType: Record<string, string | undefined> = {
      basic: credentials.clientSecret,
      header: credentials.headerValue,
      bearer: credentials.apiKey,
    };
    const secret = credentialsByType[c.auth_type];
    c.credential_hint = secret && secret.length > 4 ? secret.slice(-4) : '••••';
    return c;
  }
  async test({
    userId,
    dto,
  }: {
    userId: string;
    dto?: CreateDecisionConnectionDto;
  }) {
    let c: DecisionConnection | null;
    try {
      // A draft test may omit a saved secret; it is reused only for the
      // stored address, exactly as a save would.
      const saved = await this.get({ userId, secrets: true });
      c = dto ? this.merge(userId, dto, saved) : saved;
    } catch (error) {
      if (error instanceof DecisionError)
        return { ok: false, status: error.code };
      throw error;
    }
    if (!c) throw new NotFoundException();
    const result = await this.probe(c);
    if (!dto)
      await this.db
        .getRepository(DecisionConnection)
        .update(
          { user_id: userId, id: c.id, revision: c.revision },
          { last_test_at: new Date(), last_test_status: result.status },
        );
    return result;
  }
  /**
   * Sends one neutral question. Tests have their own request budget so a busy
   * worker cannot make a save fail, and vice versa.
   */
  private async probe(c: DecisionConnection) {
    try {
      await this.client.scores(
        c,
        this.credentials(c),
        { description: 'Hello' },
        [{ key: 'q0', categoryId: '', label: 'Greeting' }],
        {
          reserve: (requests) =>
            this.limits.request({
              userId: c.user_id,
              connectionId: `${c.id ?? 'draft'}:test`,
              requests,
            }),
        },
      );
      return { ok: true, status: 'ok' };
    } catch (error) {
      return {
        ok: false,
        status: error instanceof DecisionError ? error.code : 'unavailable',
      };
    }
  }
  async save({
    userId,
    dto,
    create,
  }: {
    userId: string;
    dto: CreateDecisionConnectionDto | UpdateDecisionConnectionDto;
    create: boolean;
  }) {
    const old = await this.get({ userId, secrets: true });
    if (create && old)
      throw new ConflictException('A connection already exists');
    if (!create && !old) throw new NotFoundException();
    let c: DecisionConnection;
    const settingsChanged = this.settingsChanged(dto, old);
    try {
      c = this.merge(userId, dto, old);
      // Pausing an unchanged connection must work even if its host is gone.
      if (c.is_active || settingsChanged) await this.http.validate(c.base_url);
    } catch {
      throw new BadRequestException(
        'Invalid connection settings or address not allowed',
      );
    }
    if (/\/systemone\/?$/.test(c.base_url))
      throw new BadRequestException('Enter the API base URL ending in /v1');
    if (c.is_active) {
      const result = await this.probe(c);
      c.last_test_at = new Date();
      c.last_test_status = result.status;
      // Only failures that retrying cannot fix pause the connection. A busy
      // or briefly unreachable service keeps it on; the worker retries.
      if (PAUSING_FAILURES.has(result.status)) c.is_active = false;
    } else if (settingsChanged) {
      // A paused connection is not contacted. Changed settings make the last
      // test result meaningless, so clear it instead of showing a stale one.
      c.last_test_at = null;
      c.last_test_status = null;
    }
    return this.db.transaction(async (manager) => {
      const users: { id: string }[] = await manager.query(
        'SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL FOR KEY SHARE',
        [userId],
      );
      if (!users.length) throw new NotFoundException();
      if (old) {
        const current = await manager.findOne(DecisionConnection, {
          where: { user_id: userId },
          lock: { mode: 'pessimistic_write' },
        });
        // The revision only tracks settings that invalidate suggestions, so
        // also compare the state a save copies: a stale rename must not undo
        // a pause, a worker's auth pause or a newer test result.
        if (
          !current ||
          current.revision !== old.revision ||
          current.is_active !== old.is_active ||
          current.updated_at?.getTime() !== old.updated_at?.getTime()
        )
          throw new ConflictException(
            'Connection changed; reload before saving',
          );
      }
      c = await manager.save(c);
      return this.toDto(c);
    });
  }
  /** Whether the request changes anything that affects how the service is called. */
  private settingsChanged(
    dto: CreateDecisionConnectionDto | UpdateDecisionConnectionDto,
    old: DecisionConnection | null,
  ): boolean {
    if (!old) return true;
    const changes: [unknown, unknown][] = [
      [dto.baseUrl, old.base_url],
      [dto.model, old.model],
      [dto.authType, old.auth_type],
      [dto.authHeaderName, old.auth_header_name],
    ];
    return (
      changes.some(
        ([next, current]) => next !== undefined && next !== current,
      ) ||
      [dto.apiKey, dto.headerValue, dto.clientId, dto.clientSecret].some(
        (value) => value !== undefined,
      )
    );
  }

  async remove({ userId }: { userId: string }) {
    await this.db.transaction(async (manager) => {
      await manager.delete(DecisionConnection, { user_id: userId });
      // Queued work was authorised for this service. Close it so a
      // replacement connection only receives what a new run sends it.
      await manager.update(
        ClassificationWork,
        { user_id: userId, status: 'queued' },
        { status: 'skipped', error_code: 'connection_removed' },
      );
    });
    // Counters expire automatically; Redis outages must not fail a committed delete.
    await this.limits.clear({ userId }).catch(() => undefined);
  }
}
