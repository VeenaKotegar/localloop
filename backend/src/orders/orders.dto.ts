import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import type { OrderMode, OrderStatus, PaymentMethod } from '../common/types';

export class PaymentDetailsDto {
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{4}$/, { message: 'Card last 4 digits must be 4 numeric digits' })
  cardLast4?: string;

  @IsOptional()
  @IsString()
  cardHolder?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(0[1-9]|1[0-2])\/[0-9]{2}$/, { message: 'Expiry must be MM/YY' })
  expiry?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[\w.-]+@[\w.-]+$/, { message: 'Enter a valid UPI ID (e.g. name@upi)' })
  upiId?: string;
}

export class CheckoutDto {
  @IsIn(['Pickup', 'Delivery'])
  mode!: OrderMode;

  @IsOptional()
  @IsIn(['Credit Card', 'Debit Card', 'COD', 'UPI'])
  paymentMethod?: PaymentMethod;

  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentDetailsDto)
  paymentDetails?: PaymentDetailsDto;

  @IsOptional()
  @IsInt()
  @Min(0)
  coinsToUse?: number;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class UpdateOrderStatusDto {
  @IsIn(['Accepted', 'Rejected', 'Ready', 'Completed', 'Cancelled'])
  status!: Extract<OrderStatus, 'Accepted' | 'Rejected' | 'Ready' | 'Completed' | 'Cancelled'>;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
