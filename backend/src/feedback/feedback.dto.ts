import { IsIn, IsInt, IsString, Max, Min, MinLength } from 'class-validator';

const FEEDBACK_CATEGORIES = [
  'Shopping Experience',
  'Delivery & Pickup',
  'Payment Gateway',
  'Retailer Tools',
  'Loyalty & Coins',
  'Chatbot & App',
  'Other',
] as const;

export class CreateFeedbackDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsIn(FEEDBACK_CATEGORIES)
  category!: (typeof FEEDBACK_CATEGORIES)[number];

  @IsString()
  @MinLength(5)
  comment!: string;
}
