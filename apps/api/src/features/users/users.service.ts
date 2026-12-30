import { ClassificationLimits } from '../classification/classification-limits.service';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { In, IsNull, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Account } from '../accounts/entities/account.entity';
import { BankConnection } from '../openbanking/entities/bank-connection.entity';
import { Property } from '../properties/entities/property.entity';
import { Transaction } from '../transactions/entities/transaction.entity';
import { User } from './entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { UserRole } from 'src/auth/user-principal';
import { UserSettingsRequest } from './dto/user-settings.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  // Allowed date formats for user preference
  private static readonly ALLOWED_DATE_FORMATS = [
    'MM/DD/YYYY',
    'DD/MM/YYYY',
    'YYYY/MM/DD',
  ];

  constructor(
    @InjectRepository(User)
    private readonly repository: Repository<User>,
    private readonly classificationLimits: ClassificationLimits,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async upsertUser({
    id,
    email,
    name,
    avatar_url,
  }: {
    id: string;
    email: string;
    name?: string;
    avatar_url?: string;
  }) {
    await this.repository.upsert(
      {
        id: id,
        name: name,
        email: email,
        profile_image_url: avatar_url,
      },
      {
        conflictPaths: ['id'],
      },
    );

    const entity = await this.repository.findOne({
      where: {
        id: id,
      },
    });
    if (!entity) {
      throw new NotFoundException('User not found');
    }
    return entity;
  }

  /**
   * @deprecated Use upsertUser instead
   */
  async registerUser({
    user_id,
    dto,
  }: {
    user_id: string;
    dto: CreateUserDto;
  }): Promise<User> {
    const existingUser = await this.repository.findOne({
      where: {
        id: user_id,
      },
    });

    if (existingUser) {
      throw new ConflictException('User already registered');
    }

    return await this.repository.save({
      id: user_id,
      name: dto.name,
      email: dto.email,
      profile_src: dto.profile_src,
    });
  }

  /** The given ids that still belong to a user. */
  async findExistingIds(userIds: string[]): Promise<Set<string>> {
    const users = await this.repository.find({
      select: { id: true },
      where: { id: In(userIds) },
      withDeleted: true,
    });
    return new Set(users.map(({ id }) => id));
  }

  async findUserData(user_id: string): Promise<User | null> {
    return this.repository.findOne({
      where: {
        id: user_id,
      },
    });
  }

  async updateUser({
    user_id,
    dto,
  }: {
    user_id: string;
    dto: UpdateUserDto;
  }): Promise<User> {
    const dbEntity = await this.repository.findOne({
      where: { id: user_id },
    });

    if (dbEntity === null) {
      throw new NotFoundException();
    }

    dbEntity.name = dto.name ?? dbEntity.name;
    dbEntity.profile_image_url = dto.profile_src ?? dbEntity.profile_image_url;

    return await this.repository.save(dbEntity);
  }

  /**
   * Deletes the user and everything they own. The rows of a table with an owner
   * foreign key cascade; transactions belong to an account instead.
   */
  async removeUser(userId: string): Promise<User> {
    const removed = await this.repository.manager.transaction(
      async (manager) => {
        const owned = { where: { user_id: userId }, withDeleted: true };
        const lock = { mode: 'pessimistic_write' } as const;
        // Bank jobs hold this lock while they write through other connections.
        // Waiting for them here, before locking anything else, avoids a
        // deadlock PostgreSQL cannot see.
        await manager.find(BankConnection, { ...owned, lock });
        const user = await manager.findOne(User, {
          where: { id: userId },
          lock,
        });
        if (!user) {
          this.logger.warn(`User not found: ${userId}`);
          throw new NotFoundException('User not found');
        }
        // Property changes lock the property before its mortgages. The same
        // order here avoids a deadlock with them.
        await manager.find(Property, { ...owned, lock });
        // Locked, so nobody adds transactions to them in the meantime.
        const accounts = await manager.find(Account, { ...owned, lock });
        await manager.delete(Transaction, {
          accountId: In(accounts.map(({ id }) => id)),
        });
        return await manager.remove(user);
      },
    );
    // Database cascades purge durable classification data even if Redis is down.
    try {
      await this.classificationLimits.clear({ userId });
    } catch {
      this.logger.warn(
        'Classification rate-limit cleanup unavailable; keys expire automatically',
      );
    }
    await this.eventEmitter.emitAsync('user.deleted', { userId });
    this.logger.log(`User removed from DB: ${userId}`);
    return removed;
  }

  async getUserRoles(userId: string): Promise<UserRole[]> {
    const user = await this.repository.findOne({ where: { id: userId } });
    if (user) {
      return user.roles;
    }
    this.logger.warn(`User not found: ${userId}`);
    throw new NotFoundException('User not found');
  }

  async updateUserSettings({
    userId,
    dto,
  }: {
    userId: string;
    dto: UserSettingsRequest;
  }): Promise<User> {
    const user = await this.repository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Only what the request has, so that it can't undo a simultaneous one.
    const changes: Partial<
      Pick<
        User,
        'default_currency' | 'preferred_currencies' | 'date_format' | 'language'
      >
    > = {};
    if (dto.currencies?.default_currency) {
      changes.default_currency = dto.currencies.default_currency;
    }
    if (dto.currencies?.preferred_currencies) {
      changes.preferred_currencies = dto.currencies.preferred_currencies;
    }

    if (dto.date_format !== undefined && dto.date_format !== null) {
      const value = dto.date_format;
      if (!UsersService.ALLOWED_DATE_FORMATS.includes(value)) {
        throw new BadRequestException(
          `Invalid date_format. Allowed values: ${UsersService.ALLOWED_DATE_FORMATS.join(', ')}`,
        );
      }
      changes.date_format = value;
    }

    if (dto.language) {
      changes.language = dto.language;
    }

    if (Object.keys(changes).length > 0) {
      await this.repository.update({ id: userId }, changes);
    }
    if (dto.initial_language) {
      await this.repository.update(
        { id: userId, language: IsNull() },
        { language: dto.initial_language },
      );
    }

    const updated = await this.repository.findOne({ where: { id: userId } });
    if (!updated) {
      throw new NotFoundException('User not found');
    }
    return updated;
  }
}
