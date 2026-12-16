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
import {
  CheckoutDto,
  CreatePhoneOrderDto,
  RequestCallbackDto,
  UpdateCallbackStatusDto,
  UpdateOrderStatusDto,
} from './orders.dto';
import {
  NextMonthPredictionView,
  OrdersService,
  OrderView,
  PhoneCallbackView,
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

  @Post('phone-order')
  @Roles('retailer')
  createPhoneOrder(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePhoneOrderDto,
  ): Promise<OrderView> {
    return this.ordersService.createPhoneOrder(user, dto);
  }

  @Post('callbacks')
  @Roles('customer')
  requestCallback(
    @CurrentUser() user: AuthUser,
    @Body() dto: RequestCallbackDto,
  ): Promise<PhoneCallbackView> {
    return this.ordersService.requestCallback(user, dto);
  }

  @Get('callbacks/mine')
  @Roles('retailer')
  listCallbacks(@CurrentUser() user: AuthUser): Promise<PhoneCallbackView[]> {
    return this.ordersService.listStoreCallbacks(user.storeId);
  }

  @Patch('callbacks/:id')
  @Roles('retailer')
  updateCallback(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCallbackStatusDto,
  ): Promise<{ id: string; status: string }> {
    return this.ordersService.updateCallbackStatus(user.storeId, id, dto);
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
