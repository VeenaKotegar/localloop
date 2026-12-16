import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import type { Region, StoreCategory } from '../common/types';

const CATEGORIES: readonly StoreCategory[] = [
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

export class UpsertBrandDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsIn(CATEGORIES)
  category!: StoreCategory;

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsString()
  contactPhone?: string;

  @IsOptional()
  @IsString()
  websiteUrl?: string;
}

export class AddBrandLocationDto {
  @IsString()
  @MinLength(2)
  branchName!: string;

  @IsIn(['Bangalore City', 'Bengaluru Rural'])
  region!: Region;

  @IsString()
  @MinLength(2)
  locality!: string;

  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Pincode must be a 6-digit postal code' })
  pincode!: string;

  @IsOptional()
  @IsString()
  phone?: string;
}
