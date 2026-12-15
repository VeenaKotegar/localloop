import {
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MinLength,
} from 'class-validator';
import type { StoreCategory, UserRole } from '../common/types';

const STORE_CATEGORIES: readonly StoreCategory[] = [
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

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

  @IsString()
  @Length(4, 12)
  pin!: string;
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
}

export class LoginDto {
  @IsString()
  @Matches(/^[0-9]{10}$/, { message: 'Phone must be a 10-digit number' })
  phone!: string;

  @IsString()
  @Length(4, 12)
  pin!: string;

  @IsOptional()
  @IsIn(['retailer', 'customer'])
  role?: UserRole;
}
