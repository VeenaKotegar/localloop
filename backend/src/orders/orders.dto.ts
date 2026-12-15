import { IsIn, IsOptional, IsString } from 'class-validator';
import type { OrderMode, OrderStatus } from '../common/types';

export class CheckoutDto {
  @IsIn(['Pickup', 'Delivery'])
  mode!: OrderMode;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class UpdateOrderStatusDto {
  @IsIn(['Accepted', 'Rejected', 'Ready', 'Completed', 'Cancelled'])
  status!: Extract<OrderStatus, 'Accepted' | 'Rejected' | 'Ready' | 'Completed' | 'Cancelled'>;

  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
