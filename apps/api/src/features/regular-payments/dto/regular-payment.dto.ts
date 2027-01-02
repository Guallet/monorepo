import { ApiProperty } from '@nestjs/swagger';
import {
  RecurrenceCadence,
  RecurringPaymentType,
  RegularPayment,
} from '../entities/regular-payment.entity';

export class RegularPaymentDto {
  @ApiProperty()
  id: string;
  @ApiProperty()
  user_id: string;

  @ApiProperty({ enum: RecurringPaymentType })
  type: RecurringPaymentType;

  @ApiProperty()
  name: string;
  @ApiProperty()
  amount: number;
  @ApiProperty()
  currency: string;

  @ApiProperty({ enum: RecurrenceCadence })
  cadence: RecurrenceCadence;

  @ApiProperty({ required: false, type: String, format: 'date-time' })
  startDate?: Date;

  @ApiProperty({ required: false })
  imageUrl?: string;
  @ApiProperty({ required: false })
  categoryId?: string;
  @ApiProperty({
    description: 'The account it is paid from, or paid into for an income',
    required: false,
    format: 'uuid',
  })
  accountId?: string;

  static fromDomain(entity: RegularPayment): RegularPaymentDto {
    const dto = new RegularPaymentDto();
    dto.id = entity.id;
    dto.user_id = entity.user_id;
    dto.type = entity.type;
    dto.name = entity.name;
    dto.amount = Number(entity.amount);
    dto.currency = entity.currency;
    dto.cadence = entity.cadence;
    dto.startDate = entity.startDate ?? undefined;
    dto.imageUrl = entity.imageUrl;
    dto.categoryId = entity.categoryId ?? entity.category?.id;
    dto.accountId = entity.accountId ?? undefined;
    return dto;
  }
}
