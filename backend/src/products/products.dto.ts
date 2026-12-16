import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import type { StoreCategory } from '../common/types';

const PRODUCT_CATEGORIES: readonly StoreCategory[] = [
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

export class CreateProductDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsIn(PRODUCT_CATEGORIES)
  category!: StoreCategory;

  @IsOptional()
  @IsString()
  variant?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @Min(0)
  costPrice!: number;

  @IsNumber()
  @Min(0.01)
  price!: number;

  @IsNumber()
  @Min(0.01)
  mrp!: number;

  @IsInt()
  @Min(0)
  stock!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  lowStockThreshold?: number;

  @IsOptional()
  @IsBoolean()
  available?: boolean;

  @IsOptional()
  @IsString()
  imageUrl?: string;
}

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @IsOptional()
  @IsIn(PRODUCT_CATEGORIES)
  category?: StoreCategory;

  @IsOptional()
  @IsString()
  variant?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  costPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  price?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  mrp?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  lowStockThreshold?: number;

  @IsOptional()
  @IsBoolean()
  available?: boolean;

  @IsOptional()
  @IsString()
  imageUrl?: string;
}

export class PricingPreviewDto {
  @IsNumber()
  @Min(0)
  costPrice!: number;

  @IsNumber()
  @Min(0.01)
  price!: number;

  @IsNumber()
  @Min(0.01)
  mrp!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;
}

export class ReverseSearchDto {
  @IsOptional()
  @IsString()
  hint?: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  locality?: string;
}
