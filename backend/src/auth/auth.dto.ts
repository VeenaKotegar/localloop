import { Type } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PaymentDetailsDto } from '../orders/orders.dto';
import type { PaymentMethod, Region, StoreCategory, UserRole } from '../common/types';

const STORE_CATEGORIES: readonly StoreCategory[] = [
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

const REGIONS: readonly Region[] = ['Bangalore City', 'Bengaluru Rural'];

export class RegisterCustomerDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @Matches(/^[0-9]{10}$/, { message: 'Phone must be a 10-digit number' })
  phone!: string;

  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Pincode must be a 6-digit postal code' })
  pincode!: string;

  @IsString()
  @MinLength(2)
  locality!: string;

  @IsOptional()
  @IsIn(REGIONS)
  region?: Region;

  @IsString()
  @Length(4, 12)
  pin!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  referralCode?: string;
}

export class RegisterRetailerDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  @Matches(/^[0-9]{10}$/, { message: 'Phone must be a 10-digit number' })
  phone!: string;

  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Pincode must be a 6-digit postal code' })
  pincode!: string;

  @IsString()
  @MinLength(2)
  locality!: string;

  @IsOptional()
  @IsIn(REGIONS)
  region?: Region;

  @IsString()
  @Length(4, 12)
  pin!: string;

  @IsString()
  @MinLength(2)
  storeName!: string;

  @IsIn(STORE_CATEGORIES)
  storeCategory!: StoreCategory;

  @IsOptional()
  @IsString()
  offer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  planCode?: string;

  @IsOptional()
  @IsIn(['Credit Card', 'Debit Card', 'UPI'])
  paymentMethod?: Extract<PaymentMethod, 'Credit Card' | 'Debit Card' | 'UPI'>;

  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentDetailsDto)
  paymentDetails?: PaymentDetailsDto;
}

export class LoginDto {
  @IsString()
  @Matches(/^[0-9]{10}$/, { message: 'Phone must be a 10-digit number' })
  phone!: string;

  @IsString()
  @Length(4, 12)
  pin!: string;

  @IsOptional()
  @IsIn(['retailer', 'customer', 'developer'])
  role?: UserRole;
}
