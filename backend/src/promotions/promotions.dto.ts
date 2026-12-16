import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
} from 'class-validator';
import type { CampaignType, Region } from '../common/types';

const CAMPAIGN_TYPES: readonly CampaignType[] = [
  'NewBrandLaunch',
  'BranchExpansion',
  'StorePromo',
  'ProductSpotlight',
];

export class CreatePromotionDto {
  @IsString()
  @MinLength(3)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  bannerUrl?: string;

  @IsIn(CAMPAIGN_TYPES)
  campaignType!: CampaignType;

  @IsIn(['All', 'Bangalore City', 'Bengaluru Rural'])
  targetRegion!: Region | 'All';

  @IsOptional()
  @IsString()
  targetLocality?: string;

  @IsOptional()
  @IsString()
  targetPincode?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  budget?: number;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsDateString()
  endsAt!: string;

  @IsOptional()
  @IsUUID()
  productId?: string;
}

export class UpdatePromotionDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  bannerUrl?: string;

  @IsOptional()
  @IsIn(['All', 'Bangalore City', 'Bengaluru Rural'])
  targetRegion?: Region | 'All';

  @IsOptional()
  @IsString()
  targetLocality?: string;

  @IsOptional()
  @IsString()
  targetPincode?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  budget?: number;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}
