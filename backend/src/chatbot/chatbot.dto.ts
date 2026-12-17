import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { INDIAN_LANGUAGE_CODES, type IndianLanguageCode, type Region } from '../common/types';

export class ChatbotMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(600)
  message!: string;

  @IsOptional()
  @IsIn(['All', 'Bangalore City', 'Bengaluru Rural'])
  region?: Region | 'All';

  @IsOptional()
  @IsIn(INDIAN_LANGUAGE_CODES)
  language?: IndianLanguageCode;
}
