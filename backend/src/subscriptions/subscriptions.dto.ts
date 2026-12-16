import { IsIn, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { PaymentDetailsDto } from '../orders/orders.dto';
import type { PaymentMethod } from '../common/types';

export class CheckoutSubscriptionDto {
  @IsString()
  planCode!: string;

  @IsOptional()
  @IsIn(['Credit Card', 'Debit Card', 'UPI'])
  paymentMethod?: Extract<PaymentMethod, 'Credit Card' | 'Debit Card' | 'UPI'>;

  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentDetailsDto)
  paymentDetails?: PaymentDetailsDto;
}
