import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RecordRecentSearchDto {
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  query!: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  region?: string;

  @IsOptional()
  @IsString()
  locality?: string;
}
