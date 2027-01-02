import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateRegularPaymentDto } from './dto/create-regular-payment.dto';
import { UpdateRegularPaymentDto } from './dto/update-regular-payment.dto';
import { RegularPayment } from './entities/regular-payment.entity';
import { DeepPartial, QueryFailedError, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Account } from '../accounts/entities/account.entity';
import { Category } from '../categories/entities/category.entity';
import { removeEntity } from 'src/database/remove-entity';

const FOREIGN_KEY_VIOLATION = '23503';

@Injectable()
export class RegularPaymentsService {
  private readonly logger = new Logger(RegularPaymentsService.name);

  constructor(
    @InjectRepository(RegularPayment)
    private readonly repository: Repository<RegularPayment>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Account)
    private readonly accountRepository: Repository<Account>,
  ) {}

  private async assertOwnAccount(userId: string, accountId: string) {
    const isOwn = await this.accountRepository.exists({
      where: { user_id: userId, id: accountId },
    });
    if (!isOwn) {
      throw new BadRequestException('Invalid Account ID: Account not found');
    }
  }

  /** The account or category can be deleted between its check and the save. */
  private async save(
    payment: DeepPartial<RegularPayment>,
  ): Promise<RegularPayment> {
    try {
      return (await this.repository.save(payment)) as RegularPayment;
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === FOREIGN_KEY_VIOLATION
      ) {
        throw new BadRequestException('The account or category was not found');
      }
      throw error;
    }
  }

  async create({
    userId,
    createRegularPaymentDto,
  }: {
    userId: string;
    createRegularPaymentDto: CreateRegularPaymentDto;
  }) {
    // Verify the category is valid
    if (createRegularPaymentDto.categoryId) {
      const category = await this.categoryRepository.findOne({
        where: {
          user_id: userId,
          id: createRegularPaymentDto.categoryId,
        },
      });

      if (!category) {
        throw new BadRequestException(
          'Invalid Category ID: Category not found',
        );
      }
    }

    if (createRegularPaymentDto.accountId) {
      await this.assertOwnAccount(userId, createRegularPaymentDto.accountId);
    }

    const savedEntity = await this.save({
      user_id: userId,
      amount: createRegularPaymentDto.amount,
      cadence: createRegularPaymentDto.cadence,
      currency: createRegularPaymentDto.currency,
      name: createRegularPaymentDto.name,
      type: createRegularPaymentDto.type,
      startDate:
        createRegularPaymentDto.startDate === null
          ? null
          : new Date(createRegularPaymentDto.startDate ?? Date.now()),
      imageUrl: createRegularPaymentDto.imageUrl,
      category: createRegularPaymentDto.categoryId
        ? { id: createRegularPaymentDto.categoryId }
        : undefined,
      accountId: createRegularPaymentDto.accountId,
    });

    return savedEntity;
  }

  async findUserRegularPayments(userId: string): Promise<RegularPayment[]> {
    this.logger.debug(`Getting regular payments for user ${userId}`);
    const payments: RegularPayment[] = await this.repository.find({
      where: { user_id: userId },
      relations: {
        category: true,
      },
    });
    return payments;
  }

  async findUserRegularPayment({
    userId,
    id,
  }: {
    userId: string;
    id: string;
  }): Promise<RegularPayment> {
    const payment = await this.repository.findOne({
      where: { user_id: userId, id },
      relations: {
        category: true,
      },
    });

    if (!payment) {
      this.logger.warn(
        `Regular payment with id ${id} for user ${userId} not found`,
      );
      throw new NotFoundException('Regular payment not found');
    }

    return payment;
  }

  async update({
    id,
    userId,
    dto,
  }: {
    id: string;
    userId: string;
    dto: UpdateRegularPaymentDto;
  }): Promise<RegularPayment> {
    this.logger.debug(`Updating regular payment ${id} for user ${userId}`, dto);

    const entity = await this.repository.findOne({
      where: { user_id: userId, id: id.toString() },
    });

    if (!entity) {
      this.logger.warn(
        `Regular payment with id ${id} for user ${userId} not found`,
      );
      throw new NotFoundException('Regular payment not found');
    }

    if (dto.categoryId && dto.categoryId !== entity.categoryId) {
      // Verify the category is valid
      this.logger.debug(
        `Verifying category ${dto.categoryId} for user ${userId} to update regular payment ${id}`,
      );
      const category = await this.categoryRepository.findOne({
        where: {
          user_id: userId,
          id: dto.categoryId,
        },
      });

      if (!category) {
        throw new BadRequestException(
          'Invalid Category ID: Category not found',
        );
      }
    }

    if (dto.accountId && dto.accountId !== entity.accountId) {
      await this.assertOwnAccount(userId, dto.accountId);
    }

    const updatedEntity = await this.save({
      ...entity,
      name: dto.name ?? entity.name,
      amount: Number(dto.amount ?? entity.amount),
      currency: dto.currency ?? entity.currency,
      cadence: dto.cadence ?? entity.cadence,
      type: dto.type ?? entity.type,
      startDate:
        dto.startDate === undefined
          ? entity.startDate
          : dto.startDate === null
            ? null
            : new Date(dto.startDate),
      imageUrl: dto.imageUrl ?? entity.imageUrl,
      categoryId:
        dto.categoryId === undefined ? entity.categoryId : dto.categoryId,
      // Omitted, so that it doesn't undo a change since the entity was read.
      accountId: dto.accountId,
    });

    if (dto.accountId !== undefined) return updatedEntity;
    return { ...updatedEntity, accountId: entity.accountId };
  }

  async remove({
    userId,
    id,
  }: {
    userId: string;
    id: string;
  }): Promise<RegularPayment> {
    const payment = await this.findUserRegularPayment({ userId, id });

    if (!payment) {
      this.logger.warn(
        `Regular payment with id ${id} for user ${userId} not found`,
      );
      throw new NotFoundException('Regular payment not found');
    }

    return removeEntity(this.repository, payment);
  }
}
