import { ClassificationLimits } from '../classification/classification-limits.service';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { In } from 'typeorm';
import { Account } from '../accounts/entities/account.entity';
import { BankConnection } from '../openbanking/entities/bank-connection.entity';
import { Transaction } from '../transactions/entities/transaction.entity';
import {
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;

  const mockManager = {
    find: vi.fn(),
    findOne: vi.fn(),
    delete: vi.fn(),
    remove: vi.fn(),
    transaction: vi.fn(
      (work: (manager: unknown) => Promise<unknown>): Promise<unknown> =>
        work(mockManager),
    ),
  };

  const mockUserRepository = {
    manager: mockManager,
    find: vi.fn(),
    findOne: vi.fn(),
    save: vi.fn(),
    upsert: vi.fn(),
  };

  const mockLimits = { clear: vi.fn() };
  const mockEvents = { emitAsync: vi.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: ClassificationLimits,
          useValue: mockLimits,
        },
        { provide: EventEmitter2, useValue: mockEvents },
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepository,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);

    // Clear all mocks before each test
    vi.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('upsertUser', () => {
    it('should upsert a user and return the entity', async () => {
      const userData = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        avatar_url: 'http://example.com/avatar.jpg',
      };

      const mockUser: Partial<User> = {
        id: userData.id,
        email: userData.email,
        name: userData.name,
        profile_image_url: userData.avatar_url,
      };

      mockUserRepository.upsert.mockResolvedValue(undefined);
      mockUserRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.upsertUser(userData);

      expect(result).toEqual(mockUser);
      expect(mockUserRepository.upsert).toHaveBeenCalled();
      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { id: userData.id },
      });
    });

    it('should throw NotFoundException if user not found after upsert', async () => {
      const userData = {
        id: 'user-123',
        email: 'test@example.com',
      };

      mockUserRepository.upsert.mockResolvedValue(undefined);
      mockUserRepository.findOne.mockResolvedValue(null);

      await expect(service.upsertUser(userData)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('registerUser', () => {
    it('should register a new user', async () => {
      const userData = {
        user_id: 'user-123',
        dto: {
          name: 'Test User',
          email: 'test@example.com',
          profile_src: 'http://example.com/avatar.jpg',
        },
      };

      const mockUser: Partial<User> = {
        id: userData.user_id,
        name: userData.dto.name,
        email: userData.dto.email,
      };

      mockUserRepository.findOne.mockResolvedValue(null);
      mockUserRepository.save.mockResolvedValue(mockUser);

      const result = await service.registerUser(userData);

      expect(result).toEqual(mockUser);
      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { id: userData.user_id },
      });
      expect(mockUserRepository.save).toHaveBeenCalled();
    });

    it('should throw ConflictException if user already exists', async () => {
      const userData = {
        user_id: 'user-123',
        dto: {
          name: 'Test User',
          email: 'test@example.com',
          profile_src: 'http://example.com/avatar.jpg',
        },
      };

      const existingUser: Partial<User> = {
        id: userData.user_id,
      };

      mockUserRepository.findOne.mockResolvedValue(existingUser);

      await expect(service.registerUser(userData)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  it('findExistingIds also counts soft-deleted users', async () => {
    mockUserRepository.find.mockResolvedValue([{ id: 'user-1' }]);

    expect(await service.findExistingIds(['user-1', 'user-2'])).toEqual(
      new Set(['user-1']),
    );
    expect(mockUserRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({ withDeleted: true }),
    );
  });

  describe('findUserData', () => {
    it('should return user data', async () => {
      const userId = 'user-123';
      const mockUser: Partial<User> = {
        id: userId,
        email: 'test@example.com',
        name: 'Test User',
      };

      mockUserRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.findUserData(userId);

      expect(result).toEqual(mockUser);
      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { id: userId },
      });
    });

    it('should return null when user not found', async () => {
      const userId = 'non-existent';

      mockUserRepository.findOne.mockResolvedValue(null);

      const result = await service.findUserData(userId);

      expect(result).toBeNull();
    });
  });

  describe('updateUser', () => {
    it('should update user details', async () => {
      const updateData = {
        user_id: 'user-123',
        dto: {
          name: 'Updated Name',
          email: 'updated@example.com',
          profile_src: 'http://example.com/new-avatar.jpg',
        },
      };

      const existingUser: Partial<User> = {
        id: updateData.user_id,
        email: 'old@example.com',
        name: 'Old Name',
        profile_image_url: 'http://example.com/old-avatar.jpg',
      };

      const updatedUser: Partial<User> = {
        ...existingUser,
        name: updateData.dto.name,
        profile_image_url: updateData.dto.profile_src,
      };

      mockUserRepository.findOne.mockResolvedValue(existingUser);
      mockUserRepository.save.mockResolvedValue(updatedUser);

      const result = await service.updateUser(updateData);

      expect(result).toEqual(updatedUser);
      expect(mockUserRepository.save).toHaveBeenCalledWith(updatedUser);
    });

    it('should throw NotFoundException when user not found', async () => {
      const updateData = {
        user_id: 'non-existent',
        dto: {
          name: 'Updated Name',
        },
      };

      mockUserRepository.findOne.mockResolvedValue(null);

      await expect(service.updateUser(updateData)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('removeUser', () => {
    beforeEach(() => {
      mockManager.find.mockImplementation((entity: unknown) =>
        Promise.resolve(entity === Account ? [{ id: 'account-1' }] : []),
      );
    });

    it('should wait for bank jobs, then remove transactions and the user', async () => {
      const mockUser: Partial<User> = { id: 'user-123' };
      mockManager.findOne.mockResolvedValue(mockUser);
      mockManager.remove.mockResolvedValue(mockUser);

      await service.removeUser('user-123');

      const lock = { mode: 'pessimistic_write' };
      const owned = { where: { user_id: 'user-123' }, withDeleted: true, lock };
      expect(mockManager.find.mock.calls).toEqual([
        [BankConnection, owned],
        [Account, owned],
      ]);
      expect(mockManager.delete).toHaveBeenCalledExactlyOnceWith(Transaction, {
        accountId: In(['account-1']),
      });
      const order = [
        mockManager.find.mock.invocationCallOrder[0],
        mockManager.findOne.mock.invocationCallOrder[0],
        mockManager.find.mock.invocationCallOrder[1],
        mockManager.delete.mock.invocationCallOrder[0],
        mockManager.remove.mock.invocationCallOrder[0],
        mockEvents.emitAsync.mock.invocationCallOrder[0],
      ];
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(mockEvents.emitAsync).toHaveBeenCalledExactlyOnceWith(
        'user.deleted',
        { userId: 'user-123' },
      );
    });

    it('should remove a user and their classification limits', async () => {
      const userId = 'user-123';
      const mockUser: Partial<User> = {
        id: userId,
        email: 'test@example.com',
      };

      mockManager.findOne.mockResolvedValue(mockUser);
      mockManager.remove.mockResolvedValue(mockUser);

      const result = await service.removeUser(userId);

      expect(result).toEqual(mockUser);
      expect(mockManager.remove).toHaveBeenCalledWith(mockUser);
      expect(mockLimits.clear).toHaveBeenCalledExactlyOnceWith({ userId });
    });

    it('should remove a user when the limits cannot be cleared', async () => {
      const mockUser: Partial<User> = { id: 'user-123' };
      mockManager.findOne.mockResolvedValue(mockUser);
      mockManager.remove.mockResolvedValue(mockUser);
      mockLimits.clear.mockRejectedValueOnce(new Error('Redis is down'));

      await service.removeUser('user-123');

      expect(mockManager.remove).toHaveBeenCalledExactlyOnceWith(mockUser);
      expect(mockLimits.clear).toHaveBeenCalledExactlyOnceWith({
        userId: 'user-123',
      });
    });

    it('should throw NotFoundException when user not found', async () => {
      const userId = 'non-existent';

      mockManager.findOne.mockResolvedValue(null);

      await expect(service.removeUser(userId)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockManager.delete).not.toHaveBeenCalled();
      expect(mockLimits.clear).not.toHaveBeenCalled();
      expect(mockEvents.emitAsync).not.toHaveBeenCalled();
    });
  });

  describe('getUserRoles', () => {
    it('should return user roles', async () => {
      const userId = 'user-123';
      const mockUser: Partial<User> = {
        id: userId,
        roles: ['admin', 'beta'],
      };

      mockUserRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.getUserRoles(userId);

      expect(result).toEqual(['admin', 'beta']);
      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { id: userId },
      });
    });

    it('should throw NotFoundException when user not found', async () => {
      const userId = 'non-existent';

      mockUserRepository.findOne.mockResolvedValue(null);

      await expect(service.getUserRoles(userId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateUserSettings', () => {
    it('should update user settings', async () => {
      const settingsData = {
        userId: 'user-123',
        dto: {
          currencies: {
            default_currency: 'EUR',
            preferred_currencies: ['EUR', 'GBP'],
          },
          date_format: 'DD/MM/YYYY',
        },
      };

      const mockUser: Partial<User> = {
        id: settingsData.userId,
        default_currency: 'GBP',
        preferred_currencies: ['GBP'],
        date_format: 'MM/DD/YYYY',
      };

      const updatedUser: Partial<User> = {
        ...mockUser,
        default_currency: 'EUR',
        preferred_currencies: ['EUR', 'GBP'],
        date_format: 'DD/MM/YYYY',
      };

      mockUserRepository.findOne.mockResolvedValue(mockUser);
      mockUserRepository.save.mockResolvedValue(updatedUser);

      const result = await service.updateUserSettings(settingsData);

      expect(result).toEqual(updatedUser);
      expect(mockUserRepository.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException when user not found', async () => {
      const settingsData = {
        userId: 'non-existent',
        dto: {
          date_format: 'DD/MM/YYYY',
        },
      };

      mockUserRepository.findOne.mockResolvedValue(null);

      await expect(service.updateUserSettings(settingsData)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('saves the language and keeps it when the request has none', async () => {
      const user = { id: 'user-123', language: null };
      mockUserRepository.findOne.mockResolvedValue(user);
      mockUserRepository.save.mockImplementation((entity: User) =>
        Promise.resolve(entity),
      );

      for (const dto of [{ language: 'es' as const }, {}]) {
        const saved = await service.updateUserSettings({
          userId: user.id,
          dto,
        });
        expect(saved.language).toBe('es');
      }
    });

    it('should throw BadRequestException for invalid date format', async () => {
      const settingsData = {
        userId: 'user-123',
        dto: {
          date_format: 'INVALID_FORMAT',
        },
      };

      const mockUser: Partial<User> = {
        id: settingsData.userId,
      };

      mockUserRepository.findOne.mockResolvedValue(mockUser);

      await expect(service.updateUserSettings(settingsData)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should accept valid date formats', async () => {
      const validFormats = ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY/MM/DD'];

      for (const format of validFormats) {
        const settingsData = {
          userId: 'user-123',
          dto: {
            date_format: format,
          },
        };

        const mockUser: Partial<User> = {
          id: settingsData.userId,
          date_format: 'MM/DD/YYYY',
        };

        const updatedUser: Partial<User> = {
          ...mockUser,
          date_format: format,
        };

        mockUserRepository.findOne.mockResolvedValue(mockUser);
        mockUserRepository.save.mockResolvedValue(updatedUser);

        const result = await service.updateUserSettings(settingsData);

        expect(result.date_format).toBe(format);
      }
    });
  });
});
