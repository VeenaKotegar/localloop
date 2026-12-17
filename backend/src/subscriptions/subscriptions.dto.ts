import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentDetailsDto } from '../orders/orders.dto';
import type { PaymentMethod, SubscriptionStatus } from '../common/types';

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

export class DeveloperAssignPlanDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  planCode!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  extendYears?: number;

  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  notes?: string;
}

export class DeveloperUpdateStatusDto {
  @IsIn(['Trial', 'Active', 'PastDue', 'Expired', 'Cancelled'])
  status!: SubscriptionStatus;

  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  notes?: string;
}
