import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import type { Region } from '../common/types';

export class UpdateStoreDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  locality?: string;

  @IsOptional()
  @IsIn(['Bangalore City', 'Bengaluru Rural'])
  region?: Region;

  @IsOptional()
  @IsString()
  offer?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  distanceKm?: number;

  @IsOptional()
  @IsBoolean()
  isStoreOfDay?: boolean;
}
