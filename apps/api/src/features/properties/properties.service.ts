import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { removeEntity } from 'src/database/remove-entity';
import { Account } from 'src/features/accounts/entities/account.entity';
import { AccountType } from 'src/features/accounts/entities/accountType.model';
import { isFutureDay } from 'src/utils/calendar-day';
import {
  Currency,
  InvalidAmountError,
  InvalidCurrencyError,
  Money,
} from 'src/utils/Money';
import { CreatePropertyDto } from './dto/create-property.dto';
import type { MoneyRequest } from './dto/money.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { PropertyValuation } from './entities/property-valuation.entity';
import { Property } from './entities/property.entity';
import { getPropertyFigures } from './property-figures';

/** @throws BadRequestException unless the currency can hold the amount */
function parseMoney({ amount, currency }: MoneyRequest): Money {
  try {
    const money = Money.from({
      amount,
      currency: Currency.fromISOCode(currency),
    });
    const { code, decimalPlaces } = money.currency;
    if (Number(amount.toFixed(decimalPlaces)) !== amount) {
      throw new InvalidAmountError(`${code} has ${decimalPlaces} decimals.`);
    }
    // Larger ones can't be told apart or added up exactly.
    if (amount * 10 ** decimalPlaces > Number.MAX_SAFE_INTEGER) {
      throw new InvalidAmountError('The amount is too large.');
    }
    return money;
  } catch (error) {
    if (
      error instanceof InvalidAmountError ||
      error instanceof InvalidCurrencyError
    ) {
      throw new BadRequestException(error.message);
    }
    throw error;
  }
}

/** The values for a money value's two columns; undefined leaves them alone. */
function toColumns(value: MoneyRequest | null | undefined) {
  if (value === undefined) return { amount: undefined, currency: undefined };
  if (value === null) return { amount: null, currency: null };
  const money = parseMoney(value);
  return { amount: money.amount, currency: money.currency.code };
}

function assertNotFuture(day: string | null | undefined, field: string) {
  if (day && isFutureDay(day)) {
    throw new BadRequestException(`${field} can't be in the future`);
  }
}

/**
 * Loads the valuations, and what the figures need of the mortgages, with one
 * query each for all the properties. Joined, every valuation would be repeated
 * for every mortgage. The foreign key of a mortgage does not check its owner, so
 * the query does.
 */
async function withDetails(
  manager: EntityManager,
  userId: string,
  properties: Property[],
): Promise<Property[]> {
  if (properties.length === 0) return properties;
  const propertyId = In(properties.map(({ id }) => id));
  const valuations = await manager.getRepository(PropertyValuation).find({
    where: { propertyId },
    order: { date: 'ASC' },
  });
  const mortgages = await manager.getRepository(Account).find({
    select: { id: true, propertyId: true, balance: true, currency: true },
    where: { propertyId, user_id: userId },
    order: { created_at: 'ASC', id: 'ASC' },
  });
  const byId = new Map(properties.map((property) => [property.id, property]));
  for (const property of properties) {
    property.valuations = [];
    property.mortgages = [];
  }
  for (const valuation of valuations) {
    byId.get(valuation.propertyId)?.valuations.push(valuation);
  }
  for (const mortgage of mortgages) {
    if (mortgage.propertyId) {
      byId.get(mortgage.propertyId)?.mortgages.push(mortgage);
    }
  }
  return properties;
}

/** The ids of the linked mortgages in another currency than the property. */
function findForeignMortgages(property: Property): Set<string> {
  const { currency } = getPropertyFigures(property).currentValue;
  return new Set(
    property.mortgages
      .filter((mortgage) => mortgage.currency.toUpperCase() !== currency)
      .map(({ id }) => id),
  );
}

/**
 * Rules between fields, checked on the stored result of every change. A bank
 * sync can change the currency of a linked mortgage: `knownForeignMortgages`
 * are the ones like that before the change, which must not block it.
 */
function assertConsistent(
  property: Property,
  knownForeignMortgages: ReadonlySet<string>,
): void {
  const {
    purchase_price_currency: priceCurrency,
    purchase_costs_currency: costsCurrency,
    sale_price_currency: saleCurrency,
    purchase_date: purchaseDate,
    sale_date: saleDate,
    valuations,
  } = property;

  if (!priceCurrency && valuations.length === 0) {
    throw new BadRequestException(
      'A property needs a purchase price or a valuation',
    );
  }
  if (costsCurrency && !priceCurrency) {
    throw new BadRequestException('Purchase costs need a purchase price');
  }
  if ((saleDate === null) !== (saleCurrency === null)) {
    throw new BadRequestException(
      'A sale needs both a sale date and a sale price',
    );
  }
  if (saleDate && purchaseDate && saleDate < purchaseDate) {
    throw new BadRequestException("The sale can't be before the purchase");
  }

  const currencies = new Set(
    [
      priceCurrency,
      costsCurrency,
      saleCurrency,
      ...valuations.map(({ currency }) => currency),
    ].filter((currency) => currency !== null),
  );
  const hasNewForeignMortgage = [...findForeignMortgages(property)].some(
    (id) => !knownForeignMortgages.has(id),
  );
  if (currencies.size > 1 || hasNewForeignMortgage) {
    throw new BadRequestException(
      'All amounts and mortgages of a property must be in the same currency',
    );
  }
}

@Injectable()
export class PropertiesService {
  constructor(
    @InjectRepository(Property)
    private readonly repository: Repository<Property>,
  ) {}

  /** The user's properties with their valuations and mortgages. */
  async findAllUserProperties(userId: string): Promise<Property[]> {
    return this.readSnapshot(async (manager) =>
      withDetails(
        manager,
        userId,
        await manager.getRepository(Property).find({
          where: { user_id: userId },
          order: { created_at: 'ASC', id: 'ASC' },
        }),
      ),
    );
  }

  async findUserProperty(userId: string, id: string): Promise<Property> {
    return this.readSnapshot((manager) => this.load(manager, userId, id));
  }

  async create(userId: string, dto: CreatePropertyDto): Promise<Property> {
    return this.repository.manager.transaction(async (manager) => {
      const { id } = await manager
        .getRepository(Property)
        .save({ user_id: userId, ...this.toEntityFields(dto) });
      if (dto.valuation) {
        await this.saveValuation(
          manager,
          id,
          dto.valuation.date,
          dto.valuation.value,
        );
      }
      if (dto.mortgageIds) {
        await this.linkMortgages(manager, userId, id, dto.mortgageIds);
      }
      return this.loadConsistent(manager, userId, id);
    });
  }

  async update(
    userId: string,
    id: string,
    dto: UpdatePropertyDto,
  ): Promise<Property> {
    return this.change(userId, id, async (manager, propertyId) => {
      await manager
        .getRepository(Property)
        .save({ id: propertyId, ...this.toEntityFields(dto) });
      if (dto.mortgageIds) {
        await this.linkMortgages(manager, userId, propertyId, dto.mortgageIds);
      }
    });
  }

  /** Adds the valuation of a day, or replaces the one it has. */
  async setValuation(
    userId: string,
    id: string,
    date: string,
    value: MoneyRequest,
  ): Promise<Property> {
    return this.change(userId, id, (manager, propertyId) =>
      this.saveValuation(manager, propertyId, date, value),
    );
  }

  async removeValuation(
    userId: string,
    id: string,
    date: string,
  ): Promise<Property> {
    return this.change(userId, id, async (manager, propertyId) => {
      const { affected } = await manager
        .getRepository(PropertyValuation)
        .delete({ propertyId, date });
      if (!affected) {
        throw new NotFoundException('Valuation not found');
      }
    });
  }

  /** Deletes a property. Its mortgage accounts stay, without the link. */
  async remove(userId: string, id: string): Promise<Property> {
    const property = await this.findUserProperty(userId, id);
    return removeEntity(this.repository, property);
  }

  /**
   * Makes a change while holding the property's row, so two changes at once
   * can't each be valid alone and break a rule together. Nothing is saved if
   * the result breaks one. `work` gets the id as stored: a request can write it
   * in upper case.
   */
  private async change(
    userId: string,
    id: string,
    work: (manager: EntityManager, propertyId: string) => Promise<void>,
  ): Promise<Property> {
    return this.repository.manager.transaction(async (manager) => {
      const repository = manager.getRepository(Property);
      const locked = await repository.findOne({
        where: { id, user_id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!locked) {
        throw new NotFoundException('Property not found');
      }
      const [before] = await withDetails(manager, userId, [locked]);
      const foreignMortgages = findForeignMortgages(before);
      await work(manager, locked.id);
      return this.loadConsistent(manager, userId, id, foreignMortgages);
    });
  }

  private async loadConsistent(
    manager: EntityManager,
    userId: string,
    id: string,
    knownForeignMortgages: ReadonlySet<string> = new Set(),
  ): Promise<Property> {
    const property = await this.load(manager, userId, id);
    assertConsistent(property, knownForeignMortgages);
    return property;
  }

  /**
   * Reads all the queries of `work` from one moment. Otherwise a change made
   * between two of them could give a property without a value.
   */
  private readSnapshot<T>(
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    return this.repository.manager.transaction('REPEATABLE READ', work);
  }

  private async load(
    manager: EntityManager,
    userId: string,
    id: string,
  ): Promise<Property> {
    const property = await manager
      .getRepository(Property)
      .findOneBy({ id, user_id: userId });
    if (!property) {
      throw new NotFoundException('Property not found');
    }
    await withDetails(manager, userId, [property]);
    return property;
  }

  private toEntityFields(dto: Partial<CreatePropertyDto> & UpdatePropertyDto) {
    assertNotFuture(dto.purchaseDate, 'purchaseDate');
    assertNotFuture(dto.saleDate, 'saleDate');
    const price = toColumns(dto.purchasePrice);
    const costs = toColumns(dto.purchaseCosts);
    const sale = toColumns(dto.salePrice);
    return {
      name: dto.name,
      address: dto.address,
      notes: dto.notes,
      purchase_date: dto.purchaseDate,
      purchase_price_amount: price.amount,
      purchase_price_currency: price.currency,
      purchase_costs_amount: costs.amount,
      purchase_costs_currency: costs.currency,
      sale_date: dto.saleDate,
      sale_price_amount: sale.amount,
      sale_price_currency: sale.currency,
    };
  }

  private async saveValuation(
    manager: EntityManager,
    propertyId: string,
    date: string,
    value: MoneyRequest,
  ): Promise<void> {
    assertNotFuture(date, 'date');
    const { amount, currency } = parseMoney(value);
    await manager
      .getRepository(PropertyValuation)
      .upsert({ propertyId, date, amount, currency: currency.code }, [
        'propertyId',
        'date',
      ]);
  }

  /** Links exactly these mortgages to the property, and unlinks the rest. */
  private async linkMortgages(
    manager: EntityManager,
    userId: string,
    propertyId: string,
    mortgageIds: string[],
  ): Promise<void> {
    // PostgreSQL returns ids in lower case; a request can write them either way.
    const ids = [...new Set(mortgageIds.map((id) => id.toLowerCase()))];
    const repository = manager.getRepository(Account);
    // Locked, so their type, currency and link can't change meanwhile.
    const accounts = await repository.find({
      where: { id: In(ids), user_id: userId },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    if (accounts.length !== ids.length) {
      throw new NotFoundException('Mortgage account not found');
    }
    if (accounts.some(({ type }) => type !== AccountType.MORTGAGE)) {
      throw new BadRequestException(
        'Only mortgage accounts can be linked to a property',
      );
    }
    if (
      accounts.some(
        (account) => account.propertyId && account.propertyId !== propertyId,
      )
    ) {
      throw new ConflictException(
        'A mortgage is already linked to another property',
      );
    }
    await repository.update(
      { user_id: userId, propertyId, id: Not(In(ids)) },
      { propertyId: null },
    );
    await repository.update({ user_id: userId, id: In(ids) }, { propertyId });
  }
}
