import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PaymentDetailsDto } from '../orders/orders.dto';
import type { OrderMode, PaymentMethod } from '../common/types';

export class CreateGroupDealDto {
  @IsUUID()
  productId!: string;

  @IsString()
  @MinLength(3)
  title!: string;

  @IsNumber()
  @Min(1)
  dealPrice!: number;

  @IsInt()
  @Min(2)
  minQty!: number;

  @IsInt()
  @Min(2)
  maxQty!: number;

  @IsOptional()
  @IsIn(['Pickup', 'Delivery'])
  mode?: OrderMode;

  @IsDateString()
  endsAt!: string;
}

export class JoinGroupDealDto {
  @IsInt()
  @Min(1)
  qty!: number;
}

export class CheckoutGroupDealDto {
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
