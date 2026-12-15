import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { CheckoutDto, UpdateOrderStatusDto } from './orders.dto';
import {
  NextMonthPredictionView,
  OrdersService,
  OrderView,
  RetailerOrdersSummary,
} from './orders.service';

@Controller('api/orders')
@UseGuards(AuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('checkout')
  @Roles('customer')
  checkout(
    @CurrentUser() user: AuthUser,
    @Body() dto: CheckoutDto,
  ): Promise<OrderView[]> {
    return this.ordersService.checkout(user, dto);
  }

  @Get('customer')
  @Roles('customer')
  getCustomerOrders(@CurrentUser() user: AuthUser): Promise<OrderView[]> {
    return this.ordersService.getCustomerOrders(user.sub);
  }

  @Get('retailer')
  @Roles('retailer')
  getRetailerOrders(@CurrentUser() user: AuthUser): Promise<RetailerOrdersSummary> {
    return this.ordersService.getRetailerOrders(user.storeId);
  }

  @Get('prediction')
  @Roles('retailer')
  getPrediction(@CurrentUser() user: AuthUser): Promise<NextMonthPredictionView> {
    return this.ordersService.getRetailerPrediction(user.storeId);
  }

  @Patch(':id/status')
  @Roles('retailer', 'customer')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ): Promise<OrderView> {
    return this.ordersService.transitionOrderStatus(user, id, dto);
  }
}
