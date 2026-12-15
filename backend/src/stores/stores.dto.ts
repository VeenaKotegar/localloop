import { IsBoolean, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdateStoreDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  locality?: string;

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
