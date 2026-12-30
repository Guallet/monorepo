import { ApiProperty } from '@nestjs/swagger';
import { Property } from '../entities/property.entity';
import { getPropertyFigures, toMoneyValue } from '../property-figures';
import { PropertyMoneyDto } from './money.dto';
import { PropertyValuationDto } from './property-valuation.dto';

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

  @ApiProperty({ type: () => PropertyMoneyDto, nullable: true })
  purchasePrice: PropertyMoneyDto | null;

  @ApiProperty({
    type: () => PropertyMoneyDto,
    nullable: true,
    description: 'Fees and taxes paid when buying',
  })
  purchaseCosts: PropertyMoneyDto | null;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The day it was sold, or null if it is still owned',
  })
  saleDate: string | null;

  @ApiProperty({ type: () => PropertyMoneyDto, nullable: true })
  salePrice: PropertyMoneyDto | null;

  @ApiProperty({
    type: () => PropertyMoneyDto,
    description: 'The latest valuation, or the purchase price without one',
  })
  currentValue: PropertyMoneyDto;

  @ApiProperty({
    type: String,
    format: 'date',
    nullable: true,
    description: 'The day of the current value, if known',
  })
  valuedOn: string | null;

  @ApiProperty({
    type: () => PropertyMoneyDto,
    nullable: true,
    description:
      'The current value, or the sale price once sold, minus the purchase price and costs. Null without a purchase price',
  })
  gain: PropertyMoneyDto | null;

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
    type: () => PropertyMoneyDto,
    nullable: true,
    description: `What is still owed on the linked mortgages, as a positive amount. ${NEEDS_ACCOUNTS_READ}`,
  })
  mortgageDebt: PropertyMoneyDto | null;

  @ApiProperty({
    type: () => PropertyMoneyDto,
    nullable: true,
    description: `The current value minus the mortgage debt. Null once sold. ${NEEDS_ACCOUNTS_READ}`,
  })
  equity: PropertyMoneyDto | null;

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
