import { ApiProperty } from '@nestjs/swagger';
import { Property } from '../entities/property.entity';
import { getPropertyFigures, toMoneyValue } from '../property-figures';
import { MoneyDto } from './money.dto';
import { PropertyValuationDto } from './property-valuation.dto';

const NEEDS_ONE_CURRENCY =
  'Null when a linked mortgage is in another currency than the property';
const NEEDS_ACCOUNTS_READ = 'Null for tokens without the accounts:read scope';

export class PropertyDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'The name of the property' })
  name: string;

  @ApiProperty({ type: String, nullable: true })
  address: string | null;

  @ApiProperty({ type: String, nullable: true })
  notes: string | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The day it was bought',
  })
  purchaseDate: string | null;

  @ApiProperty({ type: () => MoneyDto, nullable: true })
  purchasePrice: MoneyDto | null;

  @ApiProperty({
    type: () => MoneyDto,
    nullable: true,
    description: 'Fees and taxes paid when buying',
  })
  purchaseCosts: MoneyDto | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The day it was sold, or null if it is still owned',
  })
  saleDate: string | null;

  @ApiProperty({ type: () => MoneyDto, nullable: true })
  salePrice: MoneyDto | null;

  @ApiProperty({
    type: () => MoneyDto,
    description:
      'The latest valuation, or the purchase price without one since the purchase',
  })
  currentValue: MoneyDto;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The day of the current value, if known',
  })
  valuedOn: string | null;

  @ApiProperty({
    type: () => MoneyDto,
    nullable: true,
    description:
      'The current value, or the sale price once sold, minus the purchase price and costs. Null without a purchase price',
  })
  gain: MoneyDto | null;

  @ApiProperty({
    type: () => [PropertyValuationDto],
    description: 'Valuations, oldest first; one per day at most',
  })
  valuations: PropertyValuationDto[];

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'The mortgage accounts on the property',
  })
  mortgageIds: string[];

  @ApiProperty({
    type: () => MoneyDto,
    nullable: true,
    description: `What is still owed on the linked mortgages: positive is debt. ${NEEDS_ONE_CURRENCY}. ${NEEDS_ACCOUNTS_READ}`,
  })
  mortgageDebt: MoneyDto | null;

  @ApiProperty({
    type: () => MoneyDto,
    nullable: true,
    description: `The current value minus the mortgage debt. Null once sold. ${NEEDS_ONE_CURRENCY}. ${NEEDS_ACCOUNTS_READ}`,
  })
  equity: MoneyDto | null;

  /** `showDebt` is false if the caller may not see account balances. */
  static fromDomain(
    domain: Property,
    { showDebt }: { showDebt: boolean },
  ): PropertyDto {
    const figures = getPropertyFigures(domain);
    return {
      id: domain.id,
      name: domain.name,
      address: domain.address,
      notes: domain.notes,
      purchaseDate: domain.purchase_date,
      purchasePrice: toMoneyValue(
        domain.purchase_price_amount,
        domain.purchase_price_currency,
      ),
      purchaseCosts: toMoneyValue(
        domain.purchase_costs_amount,
        domain.purchase_costs_currency,
      ),
      saleDate: domain.sale_date,
      salePrice: toMoneyValue(
        domain.sale_price_amount,
        domain.sale_price_currency,
      ),
      currentValue: figures.currentValue,
      valuedOn: figures.valuedOn,
      gain: figures.gain,
      valuations: domain.valuations
        .map(({ date, amount, currency }) => ({
          date,
          value: { amount: Number(amount), currency },
        }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      mortgageIds: domain.mortgages.map(({ id }) => id),
      // Together with the public value, either would give the balance away.
      mortgageDebt: showDebt ? figures.mortgageDebt : null,
      equity: showDebt ? figures.equity : null,
    };
  }
}
