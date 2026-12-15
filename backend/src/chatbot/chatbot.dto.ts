import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import type { Region } from '../common/types';

export class ChatbotMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(600)
  message!: string;

  @IsOptional()
  @IsIn(['All', 'Bangalore City', 'Bengaluru Rural'])
  region?: Region | 'All';
}
