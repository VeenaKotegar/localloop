import { IsIn, IsInt, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import type { StoreCategory } from '../common/types';

const CATEGORIES: readonly StoreCategory[] = [
  'Grocery',
  'Pharma',
  'Hardware',
  'Clothing',
  'Electronics',
  'Other',
];

export class CreateRequestDto {
  @IsString()
  @MinLength(2)
  itemName!: string;

  @IsIn(CATEGORIES)
  category!: StoreCategory;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateReplyDto {
  @IsNumber()
  @Min(1)
  quotedPrice!: number;

  @IsInt()
  @Min(1)
  availableQty!: number;

  @IsOptional()
  @IsString()
  message?: string;
}
