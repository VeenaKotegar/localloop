import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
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

  @IsOptional()
  @IsString()
  referralCode?: string;
}

export class UpdateOrderStatusDto {
  @IsIn(['Accepted', 'Rejected', 'Ready', 'Completed', 'Cancelled'])
  status!: Extract<OrderStatus, 'Accepted' | 'Rejected' | 'Ready' | 'Completed' | 'Cancelled'>;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

export class RequestCallbackDto {
  @IsUUID()
  storeId!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateCallbackStatusDto {
  @IsIn(['CalledBack', 'Converted', 'Closed'])
  status!: 'CalledBack' | 'Converted' | 'Closed';
}

export class PhoneOrderItemDto {
  @IsUUID()
  productId!: string;

  @IsInt()
  @Min(1)
  qty!: number;
}

export class CreatePhoneOrderDto {
  @IsString()
  @Matches(/^[0-9]{10}$/, { message: 'Customer phone must be 10 numeric digits' })
  customerPhone!: string;

  @IsIn(['Pickup', 'Delivery'])
  mode!: OrderMode;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsUUID()
  callbackId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PhoneOrderItemDto)
  items!: PhoneOrderItemDto[];
}
